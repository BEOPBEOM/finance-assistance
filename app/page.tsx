export default function Home() {
  return (
    <div className="flex min-h-full flex-col">
      <header className="border-b border-zinc-200 bg-white px-6 py-4 dark:border-zinc-800 dark:bg-zinc-900">
        <h1 className="text-lg font-semibold tracking-tight">
          고객 맞춤형 포트폴리오 대쉬보드
        </h1>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
          고객별 자산 구성과 성과를 한눈에 확인하세요.
        </p>
      </header>

      <main className="flex flex-1 flex-col items-center justify-center px-6 py-16">
        <div className="w-full max-w-2xl rounded-2xl border border-dashed border-zinc-300 bg-white p-10 text-center shadow-sm dark:border-zinc-700 dark:bg-zinc-900">
          <p className="text-sm font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            준비 중
          </p>
          <h2 className="mt-3 text-2xl font-semibold">
            대시보드를 구성할 준비가 되었습니다
          </h2>
          <p className="mt-3 text-base leading-7 text-zinc-600 dark:text-zinc-400">
            포트폴리오 차트, 고객 목록, 시장 데이터 등 필요한 기능을 이곳에
            추가할 수 있습니다.
          </p>
        </div>
      </main>
    </div>
  );
}
