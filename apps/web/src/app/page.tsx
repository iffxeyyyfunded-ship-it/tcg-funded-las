import Link from "next/link";

export default function Home() {
  return (
    <main className="min-h-screen">
      {/* Hero Section */}
      <section className="relative overflow-hidden">
        {/* Background gradient */}
        <div className="absolute inset-0 bg-gradient-to-br from-primary-900/20 via-gray-950 to-gray-950" />

        {/* Grid pattern */}
        <div className="absolute inset-0 bg-[linear-gradient(to_right,#1e293b_1px,transparent_1px),linear-gradient(to_bottom,#1e293b_1px,transparent_1px)] bg-[size:4rem_4rem] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_0%,#000_70%,transparent_100%)]" />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-20 pb-32">
          <div className="text-center">
            <h1 className="text-5xl md:text-7xl font-bold tracking-tight mb-6">
              <span className="bg-gradient-to-r from-primary-400 to-primary-600 bg-clip-text text-transparent">
                Trade Our Capital
              </span>
              <br />
              <span className="text-white">Keep Up to 80%</span>
            </h1>
            <p className="text-xl text-gray-400 max-w-2xl mx-auto mb-10">
              Pass our trading challenge and get funded with up to $200,000.
              Trade forex, indices, and commodities with our capital.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Link
                href="/challenge/purchase"
                className="px-8 py-4 bg-primary-600 hover:bg-primary-700 text-white font-semibold rounded-lg transition-all hover:scale-105"
              >
                Start Challenge
              </Link>
              <Link
                href="/auth/login"
                className="px-8 py-4 glass hover:bg-gray-800 text-white font-semibold rounded-lg transition-all"
              >
                Sign In
              </Link>
            </div>
          </div>

          {/* Stats */}
          <div className="mt-20 grid grid-cols-2 md:grid-cols-4 gap-8">
            {[
              { label: "Funded Traders", value: "2,500+" },
              { label: "Capital Provided", value: "$50M+" },
              { label: "Avg. Payout", value: "$8,500" },
              { label: "Pass Rate", value: "45%" },
            ].map((stat) => (
              <div key={stat.label} className="text-center">
                <div className="text-3xl font-bold text-white mb-1">
                  {stat.value}
                </div>
                <div className="text-gray-400 text-sm">{stat.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="py-24 bg-gray-950">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <h2 className="text-3xl font-bold text-center mb-16">
            <span className="text-white">Why </span>
            <span className="text-primary-500">TCG Funded</span>
          </h2>
          <div className="grid md:grid-cols-3 gap-8">
            {[
              {
                title: "Instant Funding",
                description:
                  "Get funded immediately after passing. No waiting period.",
                icon: "⚡",
              },
              {
                title: "80% Profit Split",
                description:
                  "Keep the majority of your profits. We take only 20%.",
                icon: "💰",
              },
              {
                title: "Low Drawdown",
                description:
                  "5% daily / 10% total drawdown limits. Trade with flexibility.",
                icon: "📉",
              },
              {
                title: "Multiple Assets",
                description: "Trade Forex, Indices, Commodities, and Crypto.",
                icon: "🌍",
              },
              {
                title: "Scaling Plan",
                description:
                  "Grow your account up to $200K with consistent performance.",
                icon: "📈",
              },
              {
                title: "24/7 Support",
                description:
                  "Round-the-clock trader support via chat and email.",
                icon: "🎧",
              },
            ].map((feature) => (
              <div
                key={feature.title}
                className="glass p-6 rounded-xl hover:border-primary-500/50 transition-all"
              >
                <div className="text-4xl mb-4">{feature.icon}</div>
                <h3 className="text-xl font-semibold text-white mb-2">
                  {feature.title}
                </h3>
                <p className="text-gray-400">{feature.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Account Sizes */}
      <section className="py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <h2 className="text-3xl font-bold text-center mb-4">
            <span className="text-white">Choose Your </span>
            <span className="text-primary-500">Challenge</span>
          </h2>
          <p className="text-gray-400 text-center mb-16">
            Select an account size that fits your trading style
          </p>

          <div className="grid md:grid-cols-4 gap-6">
            {[
              { size: "$10,000", price: "$99", popular: false },
              { size: "$25,000", price: "$199", popular: true },
              { size: "$50,000", price: "$349", popular: false },
              { size: "$100,000", price: "$549", popular: false },
            ].map((account) => (
              <div
                key={account.size}
                className={`glass p-6 rounded-xl ${
                  account.popular
                    ? "border-primary-500 ring-2 ring-primary-500/20"
                    : ""
                }`}
              >
                {account.popular && (
                  <div className="text-xs font-semibold text-primary-400 mb-2">
                    MOST POPULAR
                  </div>
                )}
                <div className="text-3xl font-bold text-white mb-2">
                  {account.size}
                </div>
                <div className="text-2xl font-semibold text-primary-400 mb-4">
                  {account.price}
                </div>
                <ul className="text-gray-400 text-sm space-y-2 mb-6">
                  <li>✓ 5% Daily Drawdown</li>
                  <li>✓ 10% Total Drawdown</li>
                  <li>✓ 5% Profit Target</li>
                  <li>✓ 5 Min Trading Days</li>
                  <li>✓ 80% Profit Split</li>
                </ul>
                <Link
                  href="/challenge/purchase"
                  className={`block text-center py-3 rounded-lg font-semibold transition-all ${
                    account.popular
                      ? "bg-primary-600 hover:bg-primary-700 text-white"
                      : "bg-gray-800 hover:bg-gray-700 text-white"
                  }`}
                >
                  Get Started
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-24 bg-gray-950">
        <div className="max-w-4xl mx-auto px-4 text-center">
          <h2 className="text-3xl font-bold text-white mb-4">
            Ready to Start Your Trading Career?
          </h2>
          <p className="text-gray-400 mb-8">
            Join thousands of traders who have achieved financial freedom with
            TCG Funded.
          </p>
          <Link
            href="/auth/signup"
            className="inline-block px-8 py-4 bg-primary-600 hover:bg-primary-700 text-white font-semibold rounded-lg transition-all hover:scale-105"
          >
            Create Free Account
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-12 border-t border-gray-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row justify-between items-center">
            <div className="mb-4 md:mb-0">
              <span className="text-xl font-bold text-white">TCG Funded</span>
              <p className="text-gray-400 text-sm">Trade. Scale. Succeed.</p>
            </div>
            <div className="flex gap-6 text-gray-400 text-sm">
              <Link href="#" className="hover:text-white transition-colors">
                Terms
              </Link>
              <Link href="#" className="hover:text-white transition-colors">
                Privacy
              </Link>
              <Link href="#" className="hover:text-white transition-colors">
                Contact
              </Link>
            </div>
          </div>
        </div>
      </footer>
    </main>
  );
}
