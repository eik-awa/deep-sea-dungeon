//
//  ShrineNotifier.swift
//  depth-dungeon
//
//  「次の祠が開いたら知らせる」(珊瑚の祠の画面で、プレイヤーが自分で入にしたときだけ)。
//  ダンジョンローグの同名のクラスと同じ形。
//  端末の中だけで予約するローカル通知で、サーバーもプッシュ通知の権限も使わない。
//  予約は常に1件だけ。ゲーム側が起動時・挑戦したとき・アプリを離れるときに、次に開く時刻で予約し直す。
//  しばらく遊んでいない人には最後の1件のあと何も届かない。
//

import UIKit
import UserNotifications
import FirebaseAnalytics

final class ShrineNotifier: NSObject, UNUserNotificationCenterDelegate {
    static let shared = ShrineNotifier()
    private static let requestID = "sd.shrine.next"

    /// 通知から開いたことを数えるため、起動が終わる前(App の init)に呼ぶ。
    func start() {
        UNUserNotificationCenter.current().delegate = self
    }

    /// ゲーム側(web)からの依頼を処理する。
    /// - on: 許可を求めて予約する / sync: 予約し直す(許可は求めない) / off: 取り消す / settings: iOS の通知の設定を開く
    /// reply には "on"(予約できる)か "denied"(iOS の設定で許可されていない)を返す。
    func handle(_ body: [String: Any], reply: @escaping (String) -> Void) {
        let center = UNUserNotificationCenter.current()
        switch body["action"] as? String {
        case "on":
            center.requestAuthorization(options: [.alert]) { granted, _ in
                DispatchQueue.main.async {
                    if granted { self.schedule(body) }
                    Analytics.logEvent(granted ? "shrine_notify_on" : "shrine_notify_denied", parameters: [:])
                    reply(granted ? "on" : "denied")
                }
            }
        case "sync":
            center.getNotificationSettings { settings in
                let allowed = settings.authorizationStatus != .denied && settings.authorizationStatus != .notDetermined
                DispatchQueue.main.async {
                    if allowed { self.schedule(body) } else { self.cancel() }
                    reply(allowed ? "on" : "denied")
                }
            }
        case "off":
            cancel()
            Analytics.logEvent("shrine_notify_off", parameters: [:])
        case "settings":
            if let url = URL(string: UIApplication.openNotificationSettingsURLString) { UIApplication.shared.open(url) }
        default:
            break
        }
    }

    private func schedule(_ body: [String: Any]) {
        cancel()
        guard let at = (body["at"] as? NSNumber)?.doubleValue, let text = body["text"] as? String else { return }
        let wait = at / 1000 - Date().timeIntervalSince1970
        guard wait > 1 else { return }
        let content = UNMutableNotificationContent()
        content.title = "珊瑚の祠"
        content.body = text
        let trigger = UNTimeIntervalNotificationTrigger(timeInterval: wait, repeats: false)
        UNUserNotificationCenter.current().add(
            UNNotificationRequest(identifier: Self.requestID, content: content, trigger: trigger))
    }

    /// 予約と、もう届いている知らせの両方を片付ける。
    private func cancel() {
        let center = UNUserNotificationCenter.current()
        center.removePendingNotificationRequests(withIdentifiers: [Self.requestID])
        center.removeDeliveredNotifications(withIdentifiers: [Self.requestID])
    }

    // MARK: - UNUserNotificationCenterDelegate

    func userNotificationCenter(_ center: UNUserNotificationCenter, didReceive response: UNNotificationResponse,
                                withCompletionHandler completionHandler: @escaping () -> Void) {
        if response.notification.request.identifier == Self.requestID {
            Analytics.logEvent("shrine_notify_open", parameters: [:])
        }
        completionHandler()
    }
}
