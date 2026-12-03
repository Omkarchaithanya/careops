import { processJobs } from "./repository";

let timer: ReturnType<typeof setInterval> | undefined;
let running = false;

export function startCareOpsWorker() {
  if (timer) return;
  const tick = async () => {
    if (running) return;
    running = true;
    try { await processJobs(10); } finally { running = false; }
  };
  timer = setInterval(() => void tick(), 30_000);
  timer.unref?.();
  void tick();
}
