import AlarmKit
import AppIntents
import SwiftUI
import WidgetKit

/// アプリが入れた予約を、アプリとは別のプログラム（ウィジェットの拡張）から見て消せるかを確かめる。
/// 端末のログを覗けないので、結果はウィジェットの上に出す（実験用）。
@main
struct AlarmWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "AlarmWidget", provider: ResultProvider()) { entry in
            AlarmWidgetView(result: entry.result)
        }
        .configurationDisplayName("Native Trial")
        .description("アラームの予約を、ウィジェットから見て消す試験")
        .supportedFamilies([.systemMedium])
    }
}

struct ResultEntry: TimelineEntry {
    let date: Date
    let result: String
}

struct ResultProvider: TimelineProvider {
    func placeholder(in context: Context) -> ResultEntry {
        ResultEntry(date: Date(), result: ResultStore.initial)
    }

    func getSnapshot(in context: Context, completion: @escaping (ResultEntry) -> Void) {
        completion(ResultEntry(date: Date(), result: ResultStore.load()))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<ResultEntry>) -> Void) {
        let entry = ResultEntry(date: Date(), result: ResultStore.load())
        completion(Timeline(entries: [entry], policy: .never))
    }
}

struct AlarmWidgetView: View {
    let result: String

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text(result)
                .font(.caption)
                .minimumScaleFactor(0.6)
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
            HStack {
                Button("見る", intent: ListAlarmsIntent())
                Button("消す", intent: CancelAlarmsIntent())
                Button("2分後", intent: AddAlarmIntent())
            }
            .font(.caption)
        }
        .containerBackground(.background, for: .widget)
    }
}

// アプリのターゲットには入れない。入れなければ、必ず拡張の側で動く。
struct ListAlarmsIntent: AppIntent {
    static let title: LocalizedStringResource = "予約を見る"
    static let isDiscoverable = false

    func perform() async throws -> some IntentResult {
        ResultStore.save("見る", AlarmProbe.list())
        return .result()
    }
}

struct CancelAlarmsIntent: AppIntent {
    static let title: LocalizedStringResource = "予約を消す"
    static let isDiscoverable = false

    func perform() async throws -> some IntentResult {
        ResultStore.save("消す", AlarmProbe.cancelAll())
        return .result()
    }
}

struct AddAlarmIntent: AppIntent {
    static let title: LocalizedStringResource = "2 分後に鳴らす"
    static let isDiscoverable = false

    func perform() async throws -> some IntentResult {
        ResultStore.save("2分後", await AlarmProbe.add(after: 120))
        return .result()
    }
}

private enum ResultStore {
    static let initial = "アプリで予約を入れてから「見る」を押す"
    private static let key = "result"

    static func load() -> String {
        UserDefaults.standard.string(forKey: key) ?? initial
    }

    /// どのプログラムで動いたかも残す（末尾が AlarmWidget なら拡張の側）。
    static func save(_ action: String, _ result: String) {
        let time = Date().formatted(date: .omitted, time: .standard)
        let process = Bundle.main.bundleIdentifier ?? "不明"
        UserDefaults.standard.set("\(time) \(action): \(result)\n\(process)", forKey: key)
    }
}

private enum AlarmProbe {
    private struct EmptyMetadata: AlarmMetadata {}

    /// アプリの「10 分後（ウィジェットの試験）」と同じ id（src/alarm.ts の WIDGET_TEST_ID）。
    /// 一覧に見えない予約でも、id を指定すれば消せるかを確かめるため。
    private static let knownID = UUID(uuidString: "00000000-0000-4000-9000-000000000001")!

    static func list() -> String {
        let manager = AlarmManager.shared
        do {
            let alarms = try manager.alarms
            let times = alarms.map(describe).joined(separator: "、")
            return "許可 \(manager.authorizationState)・見えた予約 \(alarms.count)\n\(times)"
        } catch {
            return failure(error)
        }
    }

    static func cancelAll() -> String {
        let manager = AlarmManager.shared
        do {
            let visible = try manager.alarms.map(\.id)
            var lines = ["見えた予約 \(visible.count)"]
            for id in Set(visible).union([knownID]) {
                let name = visible.contains(id) ? "見えた予約" : "id だけの指定"
                do {
                    try manager.cancel(id: id)
                    lines.append("\(name): 取消のエラーなし")
                } catch {
                    lines.append("\(name): \(failure(error))")
                }
            }
            return lines.joined(separator: "\n")
        } catch {
            return failure(error)
        }
    }

    static func add(after seconds: TimeInterval) async -> String {
        let date = Date(timeIntervalSince1970: (Date().timeIntervalSince1970 + seconds).rounded(.up))
        let time = date.formatted(date: .omitted, time: .standard)
        let attributes = AlarmAttributes<EmptyMetadata>(
            presentation: AlarmPresentation(alert: makeAlert(label: "Widget \(time)")),
            tintColor: .accentColor)
        let configuration = AlarmManager.AlarmConfiguration.alarm(
            schedule: .fixed(date),
            attributes: attributes)
        do {
            _ = try await AlarmManager.shared.schedule(id: UUID(), configuration: configuration)
            return "\(time) に予約"
        } catch {
            return failure(error)
        }
    }

    private static func describe(_ alarm: Alarm) -> String {
        guard case .fixed(let date)? = alarm.schedule else { return "時・分の予約" }
        return date.formatted(date: .omitted, time: .standard)
    }

    private static func failure(_ error: Error) -> String {
        "失敗 \(String(reflecting: error))"
    }

    private static func makeAlert(label: String) -> AlarmPresentation.Alert {
        let title = LocalizedStringResource("\(label)")
        if #available(iOS 26.1, *) {
            return AlarmPresentation.Alert(title: title)
        }
        return AlarmPresentation.Alert(
            title: title,
            stopButton: AlarmButton(text: "Stop", textColor: .white, systemImageName: "stop.circle"))
    }
}
