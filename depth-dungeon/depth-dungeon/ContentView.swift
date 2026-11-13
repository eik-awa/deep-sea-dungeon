import SwiftUI

struct ContentView: View {
    var body: some View {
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
    }
}

#Preview {
    ContentView()
}
