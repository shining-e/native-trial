import AlarmKit
import Foundation
import SwiftUI
import UserNotifications

/// 通知が表示される直前に動き、AlarmKit の予約を通知の中身に合わせる。
/// 端末のログを覗けないので、結果を通知の本文に出す（実験用）。
final class NotificationService: UNNotificationServiceExtension {
    private var contentHandler: ((UNNotificationContent) -> Void)?
    private var content = UNMutableNotificationContent()

    override func didReceive(
        _ request: UNNotificationRequest,
        withContentHandler contentHandler: @escaping (UNNotificationContent) -> Void
    ) {
        self.contentHandler = contentHandler
        content = (request.content.mutableCopy() as? UNMutableNotificationContent) ?? content
        let sync = request.content.userInfo["sync"]
        Task {
            finish(body: await AlarmSync.apply(sync))
        }
    }

    override func serviceExtensionTimeWillExpire() {
        finish(body: "時間切れで終わらなかった")
    }

    private func finish(body: String) {
        guard let handler = contentHandler else { return }
        contentHandler = nil
        content.body = body
        handler(content)
    }
}

/// 差分でなく「これから鳴らすアラームの全部」を受け取る。時刻は 1970 年からのミリ秒。
private struct AlarmPush: Decodable {
    struct Item: Decodable {
        let id: UUID
        let at: Double
        let label: String
        var date: Date { Date(timeIntervalSince1970: at / 1000) }
    }

    /// 送った時刻。順番が入れ替わって届いた古い通知を捨てるのにも使う。
    let sentAt: Double
    let alarms: [Item]
    /// 一覧に見えない予約でも、id を指定すれば消せるかを確かめるため。
    let cancel: [UUID]
}

private enum AlarmSync {
    private struct EmptyMetadata: AlarmMetadata {}

    private static let lastSentAtKey = "lastSentAt"
    private static let sameTimeTolerance: TimeInterval = 0.5

    static func apply(_ payload: Any?) async -> String {
        do {
            guard let payload else { return "sync がない通知" }
            let data = try JSONSerialization.data(withJSONObject: payload)
            let push = try JSONDecoder().decode(AlarmPush.self, from: data)
            return try await apply(push)
        } catch {
            return "失敗: \(String(reflecting: error))"
        }
    }

    private static func apply(_ push: AlarmPush) async throws -> String {
        let store = UserDefaults.standard
        guard push.sentAt > store.double(forKey: lastSentAtKey) else { return "古い通知なので何もしない" }

        let manager = AlarmManager.shared
        let current = try manager.alarms
        let delay = Date().timeIntervalSince1970 - push.sentAt / 1000
        var added = 0
        var canceled = 0
        var kept = 0
        var failures: [String] = []

        let wanted = Set(push.alarms.map(\.id))
        let stale = Set(current.map(\.id)).union(push.cancel).subtracting(wanted)
        for id in stale {
            do {
                try manager.cancel(id: id)
                canceled += 1
            } catch {
                failures.append("取消 \(String(reflecting: error))")
            }
        }

        for item in push.alarms where item.date > Date() {
            do {
                if let existing = current.first(where: { $0.id == item.id }) {
                    if isScheduled(existing, at: item.date) {
                        kept += 1
                        continue
                    }
                    try manager.cancel(id: item.id)
                }
                try await schedule(item, with: manager)
                added += 1
            } catch {
                failures.append("追加 \(String(reflecting: error))")
            }
        }

        // 失敗したときは覚えず、同じ通知の送り直しを受け付ける。
        if failures.isEmpty { store.set(push.sentAt, forKey: lastSentAtKey) }

        let summary = "許可 \(manager.authorizationState)・見えた予約 \(current.count)・"
            + "追加 \(added)・取消 \(canceled)・そのまま \(kept)・"
            + String(format: "%.1f 秒で到着", delay)
        return ([summary] + failures).joined(separator: "\n")
    }

    private static func isScheduled(_ alarm: Alarm, at date: Date) -> Bool {
        guard case .fixed(let scheduled)? = alarm.schedule else { return false }
        return abs(scheduled.timeIntervalSince(date)) < sameTimeTolerance
    }

    private static func schedule(_ item: AlarmPush.Item, with manager: AlarmManager) async throws {
        let attributes = AlarmAttributes<EmptyMetadata>(
            presentation: AlarmPresentation(alert: makeAlert(label: item.label)),
            tintColor: .accentColor)
        let configuration = AlarmManager.AlarmConfiguration.alarm(
            schedule: .fixed(item.date),
            attributes: attributes)
        _ = try await manager.schedule(id: item.id, configuration: configuration)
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
