import SwiftUI
import AppTrackingTransparency
import AVFoundation
import FirebaseCore
import FirebaseAnalytics
import IronSource

@main
struct depth_dungeonApp: App {
    @Environment(\.scenePhase) private var scenePhase
    @State private var didRequestTracking = false

    init() {
        FirebaseApp.configure()
        // ATT の応答が済むまでは計測を止めておく(同意前収集を避ける)。
        Analytics.setAnalyticsCollectionEnabled(false)
        try? AVAudioSession.sharedInstance().setCategory(
            .ambient, mode: .default, options: [.mixWithOthers])
        print("[DebugBadge] Identifier: \(DebugDeviceConfig.persistentDeviceID)")
    }

    var body: some Scene {
        WindowGroup {
            ContentView()
                .ignoresSafeArea()
                .preferredColorScheme(.dark)
        }
        .onChange(of: scenePhase) { _, phase in
            if phase == .active {
                if didRequestTracking {
                    LevelPlayAdsController.shared.initializeIfNeeded()
                } else {
                    requestTrackingThenStartAds()
                }
            }
        }
    }

    /// ATT許諾 → (許諾後にのみ)米国州法(CCPA)同意・広告SDK初期化、の順に行う。
    /// 2026-11-12: Apple Review Guideline 5.1.2(i) により却下。ConsentManager の同意UI
    /// (米国IPのときだけ表示されるInMobi Choice CMP)を、ATT許諾のシステムダイアログより
    /// 前に(500ms遅延の裏で並行して)起動していたため、審査端末(米国IP)ではATTより先に
    /// このCMPダイアログが表示されてしまい、「追跡許可を求める独自のプロンプト」と
    /// 判定された。ATTのシステムダイアログを必ず最初に完了させ、その応答後にだけ
    /// 広告SDK初期化・CMPの同意フローを開始するよう順序を直した(並行実行・遅延待ちは廃止)。
    /// - GDPR は扱わない。米国外ユーザーには同意 UI を出さず広告制限もかけない。
    private func requestTrackingThenStartAds() {
        guard !didRequestTracking else { return }
        didRequestTracking = true

        LPMPrivacySettings.setCOPPA(false)

        Task {
            // まだ答えていない人には、何のための許可かを先に1画面で伝える。
            await TrackingIntro.shared.presentIfNeeded()
            await ATTrackingManager.requestTrackingAuthorization()
            Analytics.setAnalyticsCollectionEnabled(true)

            // ATT応答後にのみ、広告SDK初期化と同意フロー(米国IPのときだけ実際にUIが出る)を開始する。
            LevelPlayAdsController.shared.initialize()
            ConsentManager.shared.requestConsentIfNeeded { _ in }
        }
    }
}
