//
//  InterstitialAdController.swift
//  depth-dungeon
//
//  インタースティシャル広告(Unity LevelPlay)。JS 側は「切れ目に来た」ことだけを通知し、
//  実際に出すかどうか(頻度制御)はこのコントローラが最終判断する。
//  - 直近表示から最短 INTERSTITIAL_MIN_INTERVAL 秒
//  - 1日あたり最大 INTERSTITIAL_DAILY_LIMIT 回(UserDefaults に永続、JST の日付が変わるとリセット。
//    端末のローカル日付だと、端末のタイムゾーンを変えるだけで上限がリセットできてしまうため)
//  - アプリ起動後、最初の1回の潜航が終わるまでは出さない
//  - リワード広告の表示前後 60 秒は出さない
//  - ロード済みでなければ黙ってスキップ(ゲーム進行を止めない)
//
//  放置・カジュアル系アプリの一般的な目安(1枠あたり1日3〜6回、全枠合計15〜20回/日)に
//  合わせて1日6回とした。リワード広告(復活/2倍物資)もJS側でそれぞれ1日6回、
//  合計で1日あたり最大18回(6+6+6)になる。

import Foundation
import UIKit
import IronSource
import FirebaseAnalytics

let interstitialAdUnitID = "mx78euhqopvl1wvn"

private let INTERSTITIAL_MIN_INTERVAL: TimeInterval = 180
private let REWARD_COOLDOWN: TimeInterval = 60
private let INTERSTITIAL_DAILY_LIMIT = 6
private let dailyCountDefaultsKey = "interstitial_daily_count"
private let dailyDateDefaultsKey = "interstitial_daily_date"

/// 広告オブジェクト1つにつき1つ作るデリゲート。RewardedAdDelegate と同じ理由で、差し替え済みの
/// 古い広告オブジェクトからのコールバックを generation で見分ける。
private final class InterstitialAdDelegate: NSObject, LPMInterstitialAdDelegate {
    private weak var owner: InterstitialAdController?
    let generation: UInt64

    init(owner: InterstitialAdController, generation: UInt64) {
        self.owner = owner
        self.generation = generation
    }

    func didLoadAd(with adInfo: LPMAdInfo) { owner?.handleLoad(generation: generation) }
    func didFailToLoadAd(withAdUnitId adUnitId: String, error: Error) { owner?.handleFailToLoad(generation: generation, error: error) }
    func didDisplayAd(with adInfo: LPMAdInfo) {}
    func didFailToDisplayAd(with adInfo: LPMAdInfo, error: Error) { owner?.handleFailToDisplay(generation: generation, error: error) }
    func didClickAd(with adInfo: LPMAdInfo) {}
    func didCloseAd(with adInfo: LPMAdInfo) { owner?.handleClose(generation: generation) }
}

final class InterstitialAdController: NSObject {
    static let shared = InterstitialAdController()

    private var ad: LPMInterstitialAd?
    private var adGeneration: UInt64 = 0
    private var currentDelegate: InterstitialAdDelegate?

    private var loadStartedAt: Date?
    private var lastShownAt: Date?
    /// リワード広告を出した時刻(前後 60 秒はインタースティシャルを抑止)。
    private(set) var lastRewardAt: Date?
    /// 閉じたあと JS へ返すコールバック名(任意)。
    private var closeContext: String?
    private var onClosed: ((String) -> Void)?

    /// 起動後、最初の潜航が終わるまで抑止するためのフラグ(UserDefaults に永続不要 = セッション単位)。
    private var firstDiveComplete = false

    private var isLoading: Bool {
        guard let t = loadStartedAt else { return false }
        return Date().timeIntervalSince(t) <= 20
    }

    /// 表示中はpreload()/preloadIfNeeded()を止める(RewardedAdControllerと同じ理由。
    /// 表示中にアプリが非アクティブ→アクティブへ戻ると、scenePhase経由でpreloadIfNeeded()が
    /// 呼ばれ、表示中の広告インスタンスへの唯一の強参照(ad)が差し替わってdidCloseAd等が
    /// 届かなくなる)。表示中は広告オブジェクトとデリゲートを強参照で保持する。
    private var isShowing = false
    private var showingAd: LPMInterstitialAd?
    private var showingDelegate: InterstitialAdDelegate?
    private var showingGeneration: UInt64 = 0
    private var showStartedAt: Date?
    private var recoveryScheduled = false

    /// 日付が変わっていたらカウントをリセットしてから、今日の表示回数を返す。日付境界は JST
    /// 固定(端末のタイムゾーンに依存させない。JS側の広告日次上限と同じ考え方)。
    private var todayShownCount: Int {
        let today = Self.todayKey()
        let defaults = UserDefaults.standard
        if defaults.string(forKey: dailyDateDefaultsKey) != today {
            defaults.set(today, forKey: dailyDateDefaultsKey)
            defaults.set(0, forKey: dailyCountDefaultsKey)
            return 0
        }
        return defaults.integer(forKey: dailyCountDefaultsKey)
    }

    private func recordShown() {
        _ = todayShownCount // 日付境界をまたいでいればここでリセットさせる
        let defaults = UserDefaults.standard
        defaults.set(defaults.integer(forKey: dailyCountDefaultsKey) + 1, forKey: dailyCountDefaultsKey)
    }

    private static func todayKey() -> String {
        let f = DateFormatter()
        f.dateFormat = "yyyy-MM-dd"
        f.timeZone = TimeZone(identifier: "Asia/Tokyo")
        return f.string(from: Date())
    }

    private override init() { super.init() }

    // MARK: - ライフサイクル通知(JS からの progress で受ける)

    func noteDiveStarted() {}
    func noteZoneCleared() { firstDiveComplete = true }
    func notePartyWipe() { firstDiveComplete = true }
    func noteRewardAdShown() { lastRewardAt = Date() }

    // MARK: - ロード

    func preload() {
        guard !isShowing, !isLoading else { return }
        #if targetEnvironment(simulator)
        return
        #else
        loadStartedAt = Date()
        adGeneration += 1
        let delegate = InterstitialAdDelegate(owner: self, generation: adGeneration)
        let newAd = LPMInterstitialAd(adUnitId: interstitialAdUnitID)
        newAd.setDelegate(delegate)
        currentDelegate = delegate
        ad = newAd
        newAd.loadAd()
        #endif
    }

    func preloadIfNeeded() {
        guard !isShowing else { return }
        if let ad = ad, ad.isAdReady() { return }
        preload()
    }

    /// SDK は初期化済みのまま、インタースティシャル広告のオブジェクトだけを作り直す。
    func rebuildAd() {
        guard !isShowing else { return }
        ad = nil
        preload()
    }

    private func beginShowing(_ ad: LPMInterstitialAd, from vc: UIViewController) {
        isShowing = true
        showingAd = ad
        showingDelegate = currentDelegate
        showingGeneration = adGeneration
        showStartedAt = Date()
        ad.showAd(viewController: vc, placementName: nil)
    }

    private func endShowing() {
        isShowing = false
        showingAd = nil
        showingDelegate = nil
        showStartedAt = nil
    }

    /// フォアグラウンド復帰時に呼ぶ。広告は既に閉じているのに閉じた通知が届いていない状態で
    /// 固まっていたら、2.5秒待って本当に広告画面が残っていないか確認したうえで復旧する。
    func recoverIfShowingStuck() {
        guard isShowing, !recoveryScheduled else { return }
        recoveryScheduled = true
        let gen = showingGeneration
        DispatchQueue.main.asyncAfter(deadline: .now() + 2.5) { [weak self] in
            guard let self else { return }
            self.recoveryScheduled = false
            guard self.isShowing, self.showingGeneration == gen else { return }
            if let t = self.showStartedAt, Date().timeIntervalSince(t) < 4 { return }
            if UIApplication.shared.ddRootViewController?.presentedViewController != nil { return }
            Analytics.logEvent("interstitial_stuck_recovered", parameters: [:])
            self.fireClosed()
            self.endShowing()
            self.preload()
        }
    }

    // MARK: - 表示判断

    private var canShow: Bool {
        guard firstDiveComplete else { return false }
        if let last = lastShownAt, Date().timeIntervalSince(last) < INTERSTITIAL_MIN_INTERVAL { return false }
        if let r = lastRewardAt, Date().timeIntervalSince(r) < REWARD_COOLDOWN { return false }
        if todayShownCount >= INTERSTITIAL_DAILY_LIMIT { return false }
        return true
    }

    /// JS が「切れ目に来た」と通知したときに呼ぶ。可否判定 → 可能なら表示。
    /// 閉じたら onClosed(context) を呼ぶ(表示しなかった場合は即時に呼ぶ)。
    func maybeShow(context: String, onClosed: @escaping (String) -> Void) {
        if DebugDeviceConfig.isDebugDevice {
            showDebugTestAd(context: context, onClosed: onClosed)
            return
        }
        guard !isShowing, canShow, let ad = ad, ad.isAdReady(),
              let vc = UIApplication.shared.ddTopViewController else {
            preloadIfNeeded()
            onClosed(context)
            return
        }
        self.closeContext = context
        self.onClosed = onClosed
        lastShownAt = Date()
        recordShown()
        beginShowing(ad, from: vc)
    }

    private func showDebugTestAd(context: String, onClosed: @escaping (String) -> Void) {
        guard canShow, let vc = UIApplication.shared.ddTopViewController else { onClosed(context); return }
        lastShownAt = Date()
        recordShown()
        let alert = UIAlertController(title: "テスト全画面広告",
                                     message: "デバッグ端末のため、テスト広告を表示しています…(\(context))",
                                     preferredStyle: .alert)
        vc.present(alert, animated: true)
        DispatchQueue.main.asyncAfter(deadline: .now() + 2) {
            alert.dismiss(animated: true) { onClosed(context) }
        }
    }

    private func fireClosed() {
        let ctx = closeContext ?? ""
        let cb = onClosed
        closeContext = nil
        onClosed = nil
        cb?(ctx)
    }

    // MARK: - デリゲートからの通知(generation で古い広告オブジェクトの通知を捨てる)

    fileprivate func handleLoad(generation: UInt64) {
        guard generation == adGeneration, !isShowing else { return }
        print("[Interstitial] loaded")
        loadStartedAt = nil
    }

    fileprivate func handleFailToLoad(generation: UInt64, error: Error) {
        guard generation == adGeneration, !isShowing else { return }
        print("[Interstitial] load failed: \(error)")
        loadStartedAt = nil
        DispatchQueue.main.asyncAfter(deadline: .now() + 8) { [weak self] in self?.preloadIfNeeded() }
    }

    fileprivate func handleFailToDisplay(generation: UInt64, error: Error) {
        guard isShowing, generation == showingGeneration else { return }
        print("[Interstitial] display failed: \(error)")
        fireClosed()
        endShowing()
        preload()
    }

    fileprivate func handleClose(generation: UInt64) {
        guard isShowing, generation == showingGeneration else { return }
        fireClosed()
        endShowing()
        preload()
    }
}
