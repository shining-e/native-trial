import ActivityKit
import AlarmKit
import AppIntents
import Capacitor
import Foundation
import SwiftUI

/// 間を空けて続けて鳴る予約と、ロック画面の「止める」「開く」の試験。
/// ボタンの処理（AppIntent）はアプリのターゲットに置かないと見つけてもらえないので、プラグインもここに置く。
@objc(SeriesAlarmPlugin)
class SeriesAlarmPlugin: CAPPlugin, CAPBridgedPlugin {
    let identifier = "SeriesAlarmPlugin"
    let jsName = "SeriesAlarm"
    let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "schedule", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "list", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "events", returnType: CAPPluginReturnPromise)
    ]

    /// `times` は 1970 年からのミリ秒の並び。前の続きの予約は消してから入れる。許可は呼ぶ側が先に取る。
    /// `alternate` なら、2・4・… 回目を無音にする（前の回の音を、アプリが閉じていても止められるかの試験）。
    @objc func schedule(_ call: CAPPluginCall) {
        guard #available(iOS 26.1, *) else {
            call.unavailable("iOS 26.1 or later is required.")
            return
        }
        guard let times = call.getArray("times", Double.self), !times.isEmpty else {
            call.reject("times is required.")
            return
        }
        let dates = times.map { Date(timeIntervalSince1970: $0 / 1000) }
        let alternate = call.getBool("alternate") ?? false
        Task {
            do {
                try await AlarmSeries.schedule(at: dates, alternate: alternate)
                call.resolve()
            } catch {
                call.reject(AlarmSeries.describe(error))
            }
        }
    }

    /// 今ある予約の全部（このアプリが入れた物）。
    @objc func list(_ call: CAPPluginCall) {
        guard #available(iOS 26.1, *) else {
            call.unavailable("iOS 26.1 or later is required.")
            return
        }
        do {
            let alarms = try AlarmManager.shared.alarms.map { alarm -> [String: Any] in
                var item: [String: Any] = ["state": String(describing: alarm.state)]
                if case .fixed(let date)? = alarm.schedule {
                    item["at"] = date.timeIntervalSince1970 * 1000
                }
                return item
            }
            call.resolve(["alarms": alarms])
        } catch {
            call.reject(AlarmSeries.describe(error))
        }
    }

    /// 「止める」「開く」を押した記録。アプリを終了しても残る。
    @objc func events(_ call: CAPPluginCall) {
        call.resolve(["events": EventLog.load()])
    }
}

enum EventLog {
    private static let key = "seriesEvents"
    private static let limit = 20

    static func load() -> [String] {
        UserDefaults.standard.stringArray(forKey: key) ?? []
    }

    static func add(_ text: String) {
        let time = Date().formatted(date: .omitted, time: .standard)
        UserDefaults.standard.set(Array((load() + ["\(time) \(text)"]).suffix(limit)), forKey: key)
    }
}

@available(iOS 26.1, *)
enum AlarmSeries {
    private struct EmptyMetadata: AlarmMetadata {}
    private static let key = "seriesIDs"

    static func schedule(at dates: [Date], alternate: Bool) async throws {
        cancelAll(ids: savedIDs())
        let ids = dates.map { _ in UUID() }
        // 途中で失敗しても後で消せるよう、予約より先に覚える。
        UserDefaults.standard.set(ids.map(\.uuidString), forKey: key)
        for (index, date) in dates.enumerated() {
            let number = index + 1
            let time = date.formatted(date: .omitted, time: .standard)
            let isSilent = alternate && index % 2 == 1
            let title = "\(number)/\(dates.count) \(time)\(isSilent ? " 無音" : "")"
            let alert = AlarmPresentation.Alert(
                title: LocalizedStringResource("\(title)"),
                secondaryButton: AlarmButton(
                    text: "開く", textColor: .white, systemImageName: "arrow.up.forward.app"),
                secondaryButtonBehavior: .custom)
            let attributes = AlarmAttributes<EmptyMetadata>(
                presentation: AlarmPresentation(alert: alert),
                tintColor: .accentColor)
            let configuration = AlarmManager.AlarmConfiguration.alarm(
                schedule: .fixed(date),
                attributes: attributes,
                stopIntent: StopSeriesIntent(number: number),
                secondaryIntent: OpenSeriesIntent(number: number),
                sound: isSilent ? .named("silent.wav") : .default)
            _ = try await AlarmManager.shared.schedule(id: ids[index], configuration: configuration)
        }
    }

    /// 押された回の音を止め、ほかの回を消す。次の回に引き継がれた前の回も、鳴っている扱いのまま残るので消す。
    static func finish(action: String, number: Int) {
        let ids = savedIDs()
        var stopped = "対象なし"
        if ids.indices.contains(number - 1) {
            do {
                try AlarmManager.shared.stop(id: ids[number - 1])
                stopped = "成功"
            } catch {
                // 「止める」では、先に OS が止めていて失敗することがある。
                stopped = "失敗 \(describe(error))"
            }
        }
        let failures = cancelAll(ids: ids.enumerated().filter { $0.offset != number - 1 }.map(\.element))
        let left = (try? AlarmManager.shared.alarms.filter { ids.contains($0.id) }.count)
            .map(String.init) ?? "不明"
        EventLog.add("「\(action)」\(number) 回目: 音を止める=\(stopped)・取消の失敗 \(failures) 件・残り \(left) 件")
    }

    static func describe(_ error: Error) -> String {
        "\(error.localizedDescription) (\(String(reflecting: error)))"
    }

    private static func savedIDs() -> [UUID] {
        (UserDefaults.standard.stringArray(forKey: key) ?? []).compactMap(UUID.init(uuidString:))
    }

    @discardableResult
    private static func cancelAll(ids: [UUID]) -> Int {
        ids.filter { id in
            do {
                try AlarmManager.shared.cancel(id: id)
                return false
            } catch {
                return true
            }
        }.count
    }
}

@available(iOS 26.1, *)
struct StopSeriesIntent: LiveActivityIntent {
    static let title: LocalizedStringResource = "止める"
    static let isDiscoverable = false

    @Parameter(title: "回")
    var number: Int

    init() {}

    init(number: Int) {
        self.number = number
    }

    func perform() async throws -> some IntentResult {
        AlarmSeries.finish(action: "止める", number: number)
        return .result()
    }
}

@available(iOS 26.1, *)
struct OpenSeriesIntent: LiveActivityIntent {
    static let title: LocalizedStringResource = "開く"
    static let isDiscoverable = false
    static let openAppWhenRun = true

    @Parameter(title: "回")
    var number: Int

    init() {}

    init(number: Int) {
        self.number = number
    }

    func perform() async throws -> some IntentResult {
        AlarmSeries.finish(action: "開く", number: number)
        return .result()
    }
}
