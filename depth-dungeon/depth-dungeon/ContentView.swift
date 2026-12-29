import SwiftUI

struct ContentView: View {
    @ObservedObject private var trackingIntro = TrackingIntro.shared

    var body: some View {
        ZStack {
            VStack(spacing: 0) {
                GameWebView()
                    .background(Color.black)
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                // 高さは AdBannerView 自身が(アダプティブバナーの実サイズに合わせて)決める。
                AdBannerView(adUnitID: bannerAdUnitID)
                    .padding(.bottom, 12)   // ホームインジケータから少し持ち上げる
                    .background(Color.black)
            }
            .ignoresSafeArea(edges: .top)

            if trackingIntro.isPresented {
                TrackingIntroView(onNext: trackingIntro.proceed)
                    .transition(.opacity)
            }
        }
        .animation(.easeOut(duration: 0.25), value: trackingIntro.isPresented)
    }
}

#Preview {
    ContentView()
}
