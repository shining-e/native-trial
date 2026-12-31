import AlarmKit
import Capacitor
import Foundation
import SwiftUI

@objc(ExactAlarmPlugin)
public class ExactAlarmPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "ExactAlarmPlugin"
    public let jsName = "ExactAlarm"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "schedule", returnType: CAPPluginReturnPromise)
    ]

    /// `at` は 1970 年からのミリ秒（JavaScript の `Date.getTime()`）。許可は呼ぶ側が先に取る。
    @objc func schedule(_ call: CAPPluginCall) {
        guard #available(iOS 26.0, *) else {
            call.unavailable("AlarmKit needs iOS 26 or later.")
            return
        }
        guard let at = call.getDouble("at") else {
            call.reject("at is required.")
            return
        }
        let date = Date(timeIntervalSince1970: at / 1000)
        let label = call.getString("label") ?? "Alarm"
        let fixedID = call.getString("id").flatMap(UUID.init(uuidString:))
        Task {
            do {
                let id = try await ExactAlarmScheduler.schedule(at: date, label: label, fixedID: fixedID)
                call.resolve(["id": id.uuidString])
            } catch {
                // 端末のログを覗けないので、エラーの種類まで画面へ返す。
                call.reject("\(error.localizedDescription) (\(String(reflecting: error)))")
            }
        }
    }
}

@available(iOS 26.0, *)
private enum ExactAlarmScheduler {
    struct EmptyMetadata: AlarmMetadata {}

    static func schedule(at date: Date, label: String, fixedID: UUID?) async throws -> UUID {
        let id = fixedID ?? UUID()
        if fixedID != nil {
            // 前の予約がなければ失敗してよい。
            try? AlarmManager.shared.cancel(id: id)
        }
        let attributes = AlarmAttributes<EmptyMetadata>(
            presentation: AlarmPresentation(alert: makeAlert(label: label)),
            tintColor: .accentColor)
        let configuration = AlarmManager.AlarmConfiguration.alarm(
            schedule: .fixed(date),
            attributes: attributes)
        _ = try await AlarmManager.shared.schedule(id: id, configuration: configuration)
        return id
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
