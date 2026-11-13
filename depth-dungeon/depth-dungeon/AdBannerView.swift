//
//  AdBannerView.swift
//  depth-dungeon
//
//  画面最下部に常時表示する Unity LevelPlay(Unity Ads)バナー。
//  実装はダンジョンローグ(rogue-like-dungeon)を踏襲。
//

import SwiftUI
import Combine
import UIKit
import IronSource
import FirebaseAnalytics

/// LevelPlay の App Key。IronSource/LevelPlay ダッシュボード → Apps → App Key の値。
/// Unity Dashboard の Game ID とは別の値。
let levelPlayAppKey = "278f36ad5"
let bannerAdUnitID  = "axq4gdauvh62xqh3"

/// LevelPlay SDK の初期化状態をアプリ全体で共有する。
/// バナー広告オブジェクトは初期化完了後に生成する必要があるため、AdBannerView は
/// この状態を監視してから広告を生成する。
/// 初期化通信は起動時に広告ブロックが有効だと失敗しうる。その場合でも `isInitialized` を
/// false のまま固定せず、フォアグラウンドにいる間は指数バックオフで自動リトライし、
/// アプリ復帰時には即時リトライする。
final class LevelPlayAdsController: ObservableObject {
    static let shared = LevelPlayAdsController()

    private enum InitState { case idle, initializing, ready, failed }

    @Published private(set) var isInitialized = false

    private var state: InitState = .idle
    private var retryCount = 0
    private var retryWorkItem: DispatchWorkItem?
    private var isForeground = true
    /// バックグラウンドへ入った時刻。長時間(6時間以上)裏にいた後の復帰では、SDK セッションが
    /// 内部的に失効している可能性を疑って再初期化する(「翌日から広告が出ない」対策)。
    /// 一度 .ready になった SDK は通常二度と再初期化されず、タスクキルしない限り復旧しなかった。
    private var backgroundedAt: Date?
    private static let staleAfter: TimeInterval = 6 * 3600
    /// forceReinitialize() の連打防止(広告失敗のたびに初期化を叩くと配信に悪影響が出うる)。
    private static let reinitCooldown: TimeInterval = 10 * 60
    private var lastForcedReinitAt: Date?

    private init() {
        NotificationCenter.default.addObserver(
            self, selector: #selector(appDidEnterBackground),
            name: UIApplication.didEnterBackgroundNotification, object: nil)
    }

    @objc private func appDidEnterBackground() {
        isForeground = false
        backgroundedAt = Date()
        retryWorkItem?.cancel()
        retryWorkItem = nil
    }

    /// ATT の応答後に呼び出す。冪等。以降はフォアグラウンド復帰のたびに呼んでよい。
    func initialize() {
        initializeIfNeeded()
    }

    func initializeIfNeeded() {
        DispatchQueue.main.async { [weak self] in
            guard let self else { return }
            self.isForeground = true
            let staleReturn = self.backgroundedAt.map { Date().timeIntervalSince($0) > Self.staleAfter } ?? false
            self.backgroundedAt = nil
            switch self.state {
            case .ready where staleReturn:
                self.forceReinitialize(reason: "long_background_return")
            case .ready:
                self.recoverStuckAdsIfNeeded()
                RewardedAdController.shared.preloadIfNeeded()
                InterstitialAdController.shared.preloadIfNeeded()
            case .initializing:
                break
            case .idle, .failed:
                self.retryWorkItem?.cancel()
                self.retryWorkItem = nil
                self.startInit()
            }
        }
    }

    /// state == .ready のまま広告が出せなくなっている(SDK セッションが内部的に失効した)ことを
    /// 疑うシグナル。現在は長時間バックグラウンド復帰時(reason: "long_background_return")
    /// からのみ呼ばれる。個別の広告(バナー/リワード/インタースティシャル)の読み込み失敗は
    /// それぞれ自分の再試行・バックオフ方針に任せ、ここへは連動させない(1つの広告枠の
    /// 在庫不足が、他の広告枠やSDK全体の再初期化まで連鎖させないための切り分け)。
    /// reinitCooldown 未満の間隔で連打されないようガードする(収益に関わる分岐点のため、
    /// ネットワークへの過剰リクエストを避ける)。
    ///
    /// SDK が既に初期化済み(.ready)の場合、initWith を再度呼ぶことはしない — 成功後の
    /// 再初期化は公式ドキュメントにも挙動が明記されておらず、.initializing のまま固着する
    /// リスクがある(在庫不足のバナー失敗が3回続いただけでリワード広告の土台まで壊しかねない)。
    /// 代わりにリワード/インタースティシャル広告のオブジェクトだけを作り直す。未初期化・
    /// 初期化失敗のときは、これまで通り SDK の初期化からやり直す。
    func forceReinitialize(reason: String) {
        DispatchQueue.main.async { [weak self] in
            guard let self else { return }
            if let last = self.lastForcedReinitAt, Date().timeIntervalSince(last) < Self.reinitCooldown { return }
            switch self.state {
            case .initializing:
                return
            case .ready:
                print("[AdBanner] rebuilding ad objects (reason: \(reason)); SDK already initialized")
                Analytics.logEvent("ad_sdk_stale_reinit", parameters: ["reason": reason, "action": "rebuild_ad"])
                self.lastForcedReinitAt = Date()
                RewardedAdController.shared.rebuildAd()
                InterstitialAdController.shared.rebuildAd()
            case .idle, .failed:
                print("[AdBanner] re-initializing SDK session (reason: \(reason))")
                Analytics.logEvent("ad_sdk_stale_reinit", parameters: ["reason": reason, "action": "reinit"])
                self.lastForcedReinitAt = Date()
                self.state = .idle
                self.startInit()
            }
        }
    }

    /// フォアグラウンド復帰時、表示中のまま固着している広告が無いかを確認する(H9/原因E対策の
    /// 延長)。各コントローラ側は「本当に広告VCが前面に残っているか」を自分で確認してから
    /// 復旧するので、ここでは無条件に呼んでよい。
    func recoverStuckAdsIfNeeded() {
        RewardedAdController.shared.recoverIfShowingStuck()
        InterstitialAdController.shared.recoverIfShowingStuck()
    }

    private func startInit() {
        #if targetEnvironment(simulator)
        // シミュレータは IDFA が無くテストデバイス登録が効かないため SDK を起動しない。
        print("[AdBanner] simulator: skipping SDK init")
        return
        #else
        state = .initializing
        // Test Suite はこのメタデータを有効にしてから初期化しないと起動できない。
        // デバッグ端末以外では本番の広告配信に影響しないよう有効化しない。
        if DebugDeviceConfig.isDebugDevice {
            LevelPlay.setMetaDataWithKey("is_test_suite", value: "enable")
        }
        let request = LPMInitRequestBuilder(appKey: levelPlayAppKey).build()
        LevelPlay.initWith(request) { [weak self] _, error in
            DispatchQueue.main.async {
                guard let self else { return }
                if let error = error {
                    print("[AdBanner] init failed: \(error)")
                    self.state = .failed
                    self.scheduleRetry()
                    return
                }
                print("[AdBanner] init success")
                self.state = .ready
                self.retryCount = 0
                self.retryWorkItem?.cancel()
                self.retryWorkItem = nil
                self.isInitialized = true
                RewardedAdController.shared.preload()
                InterstitialAdController.shared.preload()
                if DebugDeviceConfig.isDebugDevice {
                    LevelPlay.validateIntegration()
                }
            }
        }
        #endif
    }

    /// 初期化失敗時、指数バックオフで再試行する(5→15→30→60秒、以降60秒固定)。
    /// 上限回数は設けない。フォアグラウンドにいる間だけ動作する。
    private func scheduleRetry() {
        guard isForeground else { return }
        let delays: [TimeInterval] = [5, 15, 30, 60]
        let delay = delays[min(retryCount, delays.count - 1)]
        retryCount += 1
        let work = DispatchWorkItem { [weak self] in
            guard let self else { return }
            if case .failed = self.state { self.startInit() }
        }
        retryWorkItem = work
        DispatchQueue.main.asyncAfter(deadline: .now() + delay, execute: work)
    }

    /// デバッグ端末(DebugDeviceConfig.isDebugDevice)からのみ呼び出す想定。
    /// LevelPlay の Test Suite を起動し、テストモードで広告在庫を確認できるようにする。
    func launchTestSuite() {
        guard let vc = UIApplication.shared.ddTopViewController else { return }
        LevelPlay.launchTestSuite(vc)
    }

    /// 画面幅に合わせたアダプティブバナーサイズ。固定320pt幅の標準バナーだと、画面の
    /// 広いiPhoneでは左右に余白ができて実際の広告が「幅が狭い」ように見えてしまうため、
    /// 端末の画面幅ぶん広げる。SDK初期化前(nilが返る)は標準サイズへフォールバックする。
    static func adaptiveBannerSize() -> LPMAdSize {
        LPMAdSize.createAdaptiveAdSize(withWidth: UIScreen.main.bounds.width) ?? LPMAdSize.banner()
    }
    static var adaptiveBannerHeight: CGFloat {
        CGFloat(adaptiveBannerSize().height)
    }
}

/// LevelPlay バナー。画面幅に合わせたアダプティブサイズで生成する(固定320x50ではない)。
private struct AdBannerUIView: UIViewRepresentable {
    let adUnitID: String

    func makeCoordinator() -> Coordinator { Coordinator() }

    func makeUIView(context: Context) -> LPMBannerAdView {
        let config = LPMBannerAdViewConfigBuilder().set(adSize: LevelPlayAdsController.adaptiveBannerSize()).build()
        let banner = LPMBannerAdView(adUnitId: adUnitID, config: config)
        banner.setDelegate(context.coordinator)
        if let vc = UIApplication.shared.ddTopViewController {
            banner.loadAd(with: vc)
            context.coordinator.requestedLoad = true
        }
        return banner
    }

    func updateUIView(_ uiView: LPMBannerAdView, context: Context) {
        // 最前面の VC がまだ無かった場合に備えて、表示更新時に補う。
        if !context.coordinator.requestedLoad, let vc = UIApplication.shared.ddTopViewController {
            uiView.loadAd(with: vc)
            context.coordinator.requestedLoad = true
        }
    }

    final class Coordinator: NSObject, LPMBannerAdViewDelegate {
        var requestedLoad = false

        // バナーの失敗は、リワード/インタースティシャルのロードやり直し・SDK再初期化とは
        // 連動させない(失敗の領域を分離する)。LevelPlay はバナーの更新を SDK が自動で行う
        // ため、ここで loadAd を自前で再試行する必要も無い。計測だけ行う。
        func didLoadAd(with adInfo: LPMAdInfo) {
            print("[AdBanner] banner loaded: \(adInfo.adUnitId)")
            Analytics.logEvent("banner_ad_result", parameters: ["result": "loaded"])
        }
        func didFailToLoadAd(withAdUnitId adUnitId: String, error: Error) {
            print("[AdBanner] banner load failed (\(adUnitId)): \(error)")
            Analytics.logEvent("banner_ad_result", parameters: [
                "result": "load_failed", "error": String(describing: error).prefix(100).description,
            ])
        }
        func didDisplayAd(with adInfo: LPMAdInfo) {
            print("[AdBanner] banner displayed")
        }
        func didFailToDisplayAd(with adInfo: LPMAdInfo, error: Error) {
            print("[AdBanner] banner display failed: \(error)")
            Analytics.logEvent("banner_ad_result", parameters: [
                "result": "display_failed", "error": String(describing: error).prefix(100).description,
            ])
        }
        func didClickAd(with adInfo: LPMAdInfo) {}
        func didLeaveApp(with adInfo: LPMAdInfo) {}
        func didExpandAd(with adInfo: LPMAdInfo) {}
        func didCollapseAd(with adInfo: LPMAdInfo) {}
    }
}

/// シミュレータ用のダミーバナー(テスト用グレー領域)。
private struct SimulatorAdPlaceholder: View {
    var body: some View {
        ZStack {
            Color(white: 0.18)
            Text("テストモード")
                .font(.system(size: 11, weight: .regular, design: .monospaced))
                .foregroundColor(Color(white: 0.55))
        }
    }
}

/// デバッグ端末用のプレースホルダー(テスト用グレー領域)。
/// タップすると LevelPlay の Test Suite が起動する。
private struct DebugAdPlaceholder: View {
    var body: some View {
        ZStack {
            Color(white: 0.18)
            Text("テストモード")
                .font(.system(size: 11, weight: .regular, design: .monospaced))
                .foregroundColor(Color(white: 0.55))
        }
        .contentShape(Rectangle())
        .onTapGesture {
            LevelPlayAdsController.shared.launchTestSuite()
        }
    }
}

/// SDK 初期化完了後にバナーを表示する。シミュレータではプレースホルダーを表示。
/// デバッグ端末(DebugDeviceConfig.isDebugDevice)では本番広告を配信せずプレースホルダーを表示する。
struct AdBannerView: View {
    let adUnitID: String
    @ObservedObject private var ads = LevelPlayAdsController.shared

    var body: some View {
        #if targetEnvironment(simulator)
        SimulatorAdPlaceholder().frame(height: 50)
        #else
        if DebugDeviceConfig.isDebugDevice {
            DebugAdPlaceholder().frame(height: 50)
        } else if ads.isInitialized {
            // 実際のバナーはアダプティブサイズで生成しているため、高さもそれに合わせる
            // (固定50ptのままだと、機種によって実際のバナーより枠が小さく/大きくなる)。
            AdBannerUIView(adUnitID: adUnitID)
                .frame(maxWidth: .infinity, maxHeight: LevelPlayAdsController.adaptiveBannerHeight)
        } else {
            // 初期化完了までの数秒、最下部が黒帯にならないよう背景色で埋める。
            Color(red: 0x03 / 255, green: 0x07 / 255, blue: 0x11 / 255).frame(height: 50)
        }
        #endif
    }
}

extension UIApplication {
    /// 現在キーになっているウインドウのルート ViewController。
    var ddRootViewController: UIViewController? {
        connectedScenes
            .compactMap { $0 as? UIWindowScene }
            .flatMap { $0.windows }
            .first { $0.isKeyWindow }?
            .rootViewController
    }

    /// 実際に画面の最前面にある ViewController。ATT ダイアログ・同意画面など、何かが
    /// モーダル表示されている間は root VC の上にそれが乗っているため、root VC のまま
    /// showAd/loadAd を呼ぶと失敗することがある。presentedViewController を辿って
    /// 最前面を返す。広告の表示・読み込みは常にこちらを使う。
    var ddTopViewController: UIViewController? {
        var vc = ddRootViewController
        while let presented = vc?.presentedViewController {
            vc = presented
        }
        return vc
    }
}
