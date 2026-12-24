import { Paged } from "./Paged";
import { type Dish } from "./model";
import { seed } from "./seed";
import { useEffect, useRef, useState } from "react";
import { android } from "./platform";
import chef from "./chef.png";
const assets = import.meta.glob<string>("./covers/*.webp", {
  import: "default",
  eager: true,
});
const file = (id: string) => assets["./covers/" + id + ".webp"];
const coverValues = Object.values(assets);
export const coverTotal = coverValues.length;
export const webCacheable =
  import.meta.env.MODE === "web" &&
  !android &&
  /^https?:$/.test(location.protocol) &&
  "caches" in window &&
  "serviceWorker" in navigator;
const named = new Map(seed.map((d) => [d.name, d.id]));
const covers = [...new Map(seed.map((d) => [d.cover ?? d.id, d])).values()];
const fallback: Record<Dish["category"], string> = {
  荤菜: "in3",
  素菜: "in30",
  主食: "in16",
  汤羹: "in14",
  饮品: "in22",
};
export function suggested(d: Dish) {
  if (d.cover && file(d.cover)) return d.cover;
  const match = named.get(d.name);
  if (match) return match;
  if (file(d.id)) return d.id;
  const clues: [RegExp, string][] = [
    [/肉丝/, "in26"],
    [/排骨/, "in4"],
    [/鸡翅/, "in0"],
    [/鸡腿/, "in6"],
    [/五花肉|红烧肉/, "in24"],
    [/虾/, "in5"],
    [/茄子/, "in12"],
    [/番茄.*蛋|西红柿.*蛋/, "in7"],
    [/豆腐/, "in29"],
    [/鸡蛋|蒸蛋/, "in31"],
    [/土豆/, "in9"],
    [/意面/, "in37"],
    [/汉堡/, "out11"],
    [/火锅|麻辣烫/, "out0"],
    [/面|粉/, "out4"],
    [/沙拉/, "out2"],
    [/披萨/, "out19"],
    [/奶茶/, "out21"],
    [/粥/, "in18"],
    [/鱼/, "in25"],
  ];
  return clues.find(([r]) => r.test(d.name))?.[1] || fallback[d.category];
}
export const localPhoto = (d: Dish) => file(suggested(d)) || file("in0");
export const photo = (d: Dish) => d.image || localPhoto(d);
export function fallbackPhoto(d: Dish, current: string) {
  return d.image && current === d.image ? localPhoto(d) : chef;
}
function withRetry(url: string, attempt: number) {
  if (!attempt || url.startsWith("data:")) return url;
  return url + (url.includes("?") ? "&" : "?") + "_r=" + attempt;
}
export function useCover(d: Dish) {
  const initial = photo(d);
  const [state, setState] = useState(() => ({
    initial,
    source: initial,
    tries: 0,
  }));
  const timer = useRef<number>(0);
  const current =
    state.initial === initial ? state : { initial, source: initial, tries: 0 };
  useEffect(() => {
    clearTimeout(timer.current);
    timer.current = 0;
    return () => {
      clearTimeout(timer.current);
      timer.current = 0;
    };
  }, [initial]);
  function onError() {
    clearTimeout(timer.current);
    timer.current = 0;
    if (current.source === chef) return;
    if (d.image && current.source === d.image) {
      setState({ initial, source: localPhoto(d), tries: 0 });
      return;
    }
    const canRetry =
      import.meta.env.MODE === "web" &&
      navigator.onLine !== false &&
      !current.source.startsWith("data:") &&
      current.tries < 2;
    if (canRetry) {
      const nextTry = current.tries + 1;
      const source = current.source;
      timer.current = window.setTimeout(() => {
        setState({ initial, source, tries: nextTry });
      }, nextTry * 900);
      return;
    }
    setState({ initial, source: chef, tries: 0 });
  }
  return {
    src: withRetry(current.source, current.tries),
    onError,
  };
}
async function openCoverCache() {
  if (!webCacheable) return null;
  const reg =
    (await navigator.serviceWorker.getRegistration()) ??
    (await navigator.serviceWorker.ready.catch(() => undefined));
  const scope = reg?.scope ?? new URL("./", location.href).href;
  const prefix = "shiguang:" + scope + ":";
  let key = (await caches.keys()).find((k) => k.startsWith(prefix));
  if (!key) {
    await navigator.serviceWorker.ready.catch(() => undefined);
    key = (await caches.keys()).find((k) => k.startsWith(prefix));
  }
  if (!key) return null;
  const cache = await caches.open(key);
  const urls = [
    ...new Set(coverValues.map((u) => new URL(u, location.href).href)),
  ];
  return { cache, urls };
}
export async function coverCacheStats() {
  const ctx = await openCoverCache();
  if (!ctx) return { cached: 0, total: coverTotal };
  const keys = new Set((await ctx.cache.keys()).map((r) => r.url));
  return {
    cached: ctx.urls.filter((u) => keys.has(u)).length,
    total: ctx.urls.length,
  };
}
export async function warmAllCovers(
  onProgress: (done: number, total: number) => void,
  signal?: AbortSignal,
) {
  const ctx = await openCoverCache();
  if (!ctx)
    return { cached: 0, total: coverTotal, failed: coverTotal, quota: false };
  const keys = new Set((await ctx.cache.keys()).map((r) => r.url));
  const missing = ctx.urls.filter((u) => !keys.has(u));
  let done = ctx.urls.length - missing.length,
    failed = 0,
    quota = false,
    cursor = 0;
  onProgress(done, ctx.urls.length);
  async function fetchOne(url: string) {
    for (let attempt = 0; attempt < 2; attempt++) {
      if (signal?.aborted) return null;
      try {
        const res = await fetch(url, { signal });
        if (
          res.ok &&
          !res.redirected &&
          res.headers.get("content-type")?.startsWith("image/")
        )
          return res;
      } catch (e) {
        if (signal?.aborted || (e as Error)?.name === "AbortError") return null;
      }
      if (attempt === 0) await new Promise((r) => window.setTimeout(r, 600));
    }
    return null;
  }
  async function worker() {
    while (cursor < missing.length && !quota && !signal?.aborted) {
      const url = missing[cursor++];
      const res = await fetchOne(url);
      if (signal?.aborted) return;
      if (!res) {
        failed++;
        continue;
      }
      try {
        if (!(await ctx!.cache.match(url))) await ctx!.cache.put(url, res);
        done++;
        onProgress(done, ctx!.urls.length);
      } catch (e) {
        if ((e as DOMException)?.name === "QuotaExceededError") quota = true;
        else failed++;
      }
    }
  }
  await Promise.all(
    Array.from({ length: Math.min(6, missing.length) }, () => worker()),
  );
  return { cached: done, total: ctx.urls.length, failed, quota };
}
export function Photo({ d }: { d: Dish }) {
  const { src, onError } = useCover(d);
  return (
    <img
      alt=""
      loading={import.meta.env.MODE === "web" ? "lazy" : "eager"}
      draggable={false}
      className="dish-photo"
      src={src}
      onError={onError}
    />
  );
}
export function Gallery({ d, pick }: { d: Dish; pick: (id: string) => void }) {
  const [open, toggle] = useState(false),
    [query, search] = useState("");
  const shown = open
    ? covers.filter((x) =>
        [
          x.name,
          x.cuisine,
          x.category,
          ...x.tags,
          ...x.ingredients.map((i) => i.name),
        ].some((s) => s.includes(query.trim())),
      )
    : [];
  return (
    <details
      className="gallery"
      onToggle={(e) => {
        toggle(e.currentTarget.open);
        if (!e.currentTarget.open) search("");
      }}
    >
      <summary>从内置高质感美食封面挑选</summary>
      {open && (
        <>
          <input
            className="mt-2"
            type="search"
            placeholder="搜索封面菜名、食材或菜系"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
          <div key={query}>
            <Paged items={shown} key={query}>
              {(x) => (
                <button
                  aria-label={"选择封面 " + x.name}
                  aria-pressed={!d.image && suggested(d) === x.id}
                  key={x.id}
                  onClick={(e) => {
                    pick(x.id);
                    e.currentTarget.closest("details")!.open = false;
                  }}
                >
                  <Photo d={x} />
                  <span>{x.name}</span>
                </button>
              )}
            </Paged>
          </div>
          {!shown.length && <p>没有匹配的封面，请换个关键词</p>}
        </>
      )}
    </details>
  );
}
