export default function Home() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-3xl flex-col justify-center px-6 py-16">
      <div className="space-y-6">
        <span className="inline-block rounded-full border border-zinc-200 bg-zinc-50 px-3 py-1 text-xs font-medium text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300">
          Meterline LLM Cost Optimizer · Day 1 Foundation
        </span>
        <h1 className="text-3xl font-semibold tracking-tight text-zinc-950 sm:text-4xl dark:text-zinc-50">
          Stop overpaying for every LLM API call.
        </h1>
        <p className="max-w-xl text-base leading-7 text-zinc-600 dark:text-zinc-400">
          Describe your LLM workload in plain English or enter your usage
          metrics to see what you spend today and how much you can save with
          model right-sizing, prompt caching, batch pricing, and routing.
        </p>
        <div className="rounded-xl border border-dashed border-zinc-300 bg-zinc-50/70 p-6 text-sm text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900/50 dark:text-zinc-300">
          <p className="font-medium text-zinc-900 dark:text-zinc-100">
            Placeholder Home Page
          </p>
          <p className="mt-1">
            The workload input form, plain-English AI intake, and deterministic
            cost engine will be wired here next.
          </p>
        </div>
      </div>
    </main>
  );
}
