import { useEffect, useRef, useState, type ContextType } from "react";
import { createPortal } from "react-dom";
import { createRoot } from "react-dom/client";
import {
  FerrisWheel,
  BookOpen,
  ShoppingBasket,
  CalendarHeart,
  Volume2,
  VolumeX,
  Utensils,
  Clock3,
  X,
  Heart,
} from "lucide-react";
import { foodNames } from "./Pantry";
import { key, load, merge, stockPatch } from "./store";
import { type Dish, type Data, day, home, uid, portions } from "./model";
import { Modal, state, beep } from "./ui";
import Decide from "./Decide";
import Library from "./Library";
import { Recipe, Editor } from "./Recipe";
import { Lists, Journal } from "./Journal";
import chef from "./chef.png";
import "./style.css";
import "./pages.css";
import "./mobile.css";
import "./themes.css";
import { ThemePicker } from "./Theme";
import { Photo } from "./Photos";
import { seed } from "./seed";
import { useLayoutEffect } from "react";
import { Soup } from "lucide-react";
import { android, useAndroidBack, embedded, guide } from "./platform";
import { useInstall } from "./Install";
const initial = load();
// Apply the saved palette before any child measures its layout.
document.documentElement.dataset.theme = initial.data.prefs.theme;
const nav = [FerrisWheel, BookOpen, ShoppingBasket, CalendarHeart],
  labels = ["选吃啥", "美食库", "清单", "足迹"],
  titles = ["今天吃什么？", "我的美食库", "菜单与清单", "美食足迹"];
function Logo() {
  return (
    <div className="logo">
      <Soup className="logo-line" />
      <svg
        viewBox="0 0 60 60"
        fill="none"
        stroke="#512b1a"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M29 28 48 4M35 29 57 12" />
        <path
          d="M6 30Q5 20 12 20Q12 13 20 14Q23 6 32 12Q41 9 43 17Q51 17 51 26L51 31Z"
          fill="#fffef3"
        />
        <path
          d="M15 24q1-3 4-3m12-1q1-3 4-2"
          stroke="#e3b683"
          strokeWidth="2"
        />
        <path d="M20 48L19 54Q29 58 40 54L38 47" fill="#ffb640" />
        <path d="M3 28Q27 31 55 28Q53 51 29 52Q7 51 3 28" fill="#ff7035" />
        <path d="M19 37v2m19-2v2m-13 1q4 6 8 0" />
        <path d="M12 40h3m27 0h3" stroke="#ffbe8a" />
      </svg>
      食光签
    </div>
  );
}
type Alarm = { id: string; name: string; end: number };
function App() {
  const [data, setData] = useState(initial.data),
    live = useRef(data),
    [blocked, setBlocked] = useState(initial.error);
  const [page, setPage] = useState(0),
    [menuPage, resetMenu] = useState(0),
    [consumed, consume] = useState<string[]>([]),
    [fridge, setFridge] = useState<{
      ids: string[];
      missing: boolean;
      urgent?: boolean;
    }>(),
    [detail, setDetail] = useState(""),
    [draft, setDraft] = useState<Dish>(),
    [text, setText] = useState(""),
    [confirm, setConfirm] = useState<{
      msg: string;
      action: () => void;
      verb: string;
    }>();
  const [alarms, setAlarms] = useState<Alarm[]>([]),
    [now, setNow] = useState(Date.now()),
    [ring, setRing] = useState<string[]>([]),
    [stamp, setStamp] = useState(day());
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = data.prefs.theme;
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute(
        "content",
        getComputedStyle(document.documentElement)
          .getPropertyValue("--base")
          .trim(),
      );
  }, [data.prefs.theme]);
  const active = data.dishes.find((d) => d.id === detail);
  const toastId = useRef(0);
  const toast = (s: string) => {
    setText(s);
    clearTimeout(toastId.current);
    toastId.current = window.setTimeout(
      () => setText(""),
      embedded && s === guide ? 6500 : 2450,
    );
  };
  const update = (patch: Partial<Data>, message?: string) => {
    const next = { ...live.current, ...patch };
    try {
      if (blocked && !patch.version) {
        toast("原存档已保护，请在足迹中查看恢复说明");
        return false;
      }
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      toast("本地存储不足或受限，未保存。请先导出备份或减少图片。");
      return false;
    }
    live.current = next;
    setData(next);
    setBlocked(false);
    if (message) toast(message);
    return true;
  };
  useEffect(() => {
    const fn = () => {
      const x = load();
      setBlocked(x.error);
      if (!x.error) {
        live.current = x.data;
        setData(x.data);
      }
    };
    window.addEventListener("storage", fn);
    const id = setInterval(() => setStamp(day()), 15000);
    return () => {
      window.removeEventListener("storage", fn);
      clearInterval(id);
    };
  }, []);
  useEffect(() => {
    if (!alarms.length) return;
    const check = () => {
      const t = Date.now();
      setNow(t);
      const done = alarms.filter((a) => a.end <= t);
      if (done.length) {
        setRing((prev) => [...prev, ...done.map((a) => a.name)]);
        if (!live.current.prefs.muted) beep("ring");
        setAlarms(alarms.filter((a) => a.end > t));
      }
    };
    const id = setInterval(check, 250);
    return () => clearInterval(id);
  }, [alarms]);
  const [layer, setLayer] = useState<Element>(document.body);
  useEffect(() => {
    const observer = new MutationObserver(() =>
      setLayer(
        document.querySelector("dialog:modal:last-of-type") || document.body,
      ),
    );
    observer.observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["open"],
    });
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    for (const el of document.querySelectorAll<HTMLElement>(".toast,.alarms")) {
      if (el.showPopover) {
        el.hidePopover();
        el.showPopover();
      }
    }
  }, [layer, detail, draft, confirm, ring, alarms, text]);
  const pending = data.shopping.filter((i) => !i.done).length;
  const api: ContextType<typeof state> = {
    data,
    blocked,
    update,
    toast,
    ask: (msg, action, verb = "确定") => setConfirm({ msg, action, verb }),
    view: (d) => setDetail(d.id),
    edit: setDraft,
    close: () => {
      setDetail("");
      setDraft(undefined);
    },
    go: (p) => {
      setFridge(undefined);
      consume([]);
      setPage(p);
      window.scrollTo(0, 0);
    },
    sound: (e) => {
      if (!live.current.prefs.muted) beep(e);
    },
    timer: (name, min) => {
      beep("start");
      setNow(Date.now());
      setAlarms((a) => [
        ...a,
        { id: uid(), name, end: Date.now() + min * 60000 },
      ]);
      toast("倒计时开始啦，记得保持页面开启");
    },
    favorite: (d) =>
      update(
        {
          dishes: data.dishes.map((x) =>
            x.id === d.id ? { ...x, favorite: !x.favorite } : x,
          ),
        },
        d.favorite ? "已取消收藏" : "已放进收藏夹",
      ),
    add: (ds, count, buy) => {
      const menu = data.menu
        .filter((o) => !ds.some((d) => d.id === o.id))
        .concat(
          ds.map((d) => ({
            id: d.id,
            count: count ?? (home(d) ? d.serves : 1),
          })),
        );
      const batches = ds
        .filter((d) => home(d) && d.ingredients.length)
        .map((d) => ({ dish: d, parts: portions(d, count ?? d.serves) }));
      update(
        {
          menu,
          ...(buy && batches.length
            ? { shopping: merge(data.shopping, batches) }
            : {}),
        },
        buy && batches.length ? "已更新菜单和买菜清单" : "已加入今日菜单",
      );
    },
    buy: (batches) =>
      batches.length
        ? update(
            { shopping: merge(data.shopping, batches) },
            "已合并到买菜清单",
          )
        : toast("这顿没有要买的食材"),
    eat: (ds) => {
      const items = (
        ds
          ? ds.map((d) => ({ id: d.id, count: home(d) ? d.serves : 1 }))
          : data.menu
      ).flatMap((o, i) => {
        const dish = ds?.[i] ?? data.dishes.find((x) => x.id === o.id);
        if (!dish) return [];
        const { name, kind, emoji, price, cuisine } = dish;
        return [
          {
            ...o,
            name,
            kind,
            emoji,
            price,
            ...(data.dishes.some((x) => x.id === o.id) ? { cuisine } : {}),
          },
        ];
      });
      if (!items.length) return;
      const menu = data.menu.filter((o) => !items.some((i) => i.id === o.id));
      if (
        update(
          {
            menu,
            chef: menu.length ? data.chef : "",
            history: [
              { id: uid(), time: Date.now(), items, chef: ds ? "" : data.chef },
              ...data.history,
            ],
          },
          "开吃啦！已记入美食足迹",
        )
      ) {
        api.sound("win");
        const names = items.flatMap(
          (o) =>
            data.dishes
              .find((d) => d.id === o.id && home(d))
              ?.ingredients.filter((i) => !i.extra)
              .map((i) => i.name) ?? [],
        );
        consume(
          data.pantryItems
            .filter((i) => foodNames(i.name).some((n) => names.includes(n)))
            .map((i) => i.id),
        );
      }
    },
  };
  const install = useInstall();
  useAndroidBack(() => {
    if (page === 0 && !fridge) return false;
    api.go(0);
    return true;
  }, toast);
  const muted = data.prefs.muted;
  return (
    <state.Provider value={api}>
      <aside>
        <Logo />
        <nav>
          {nav.map((Icon, i) => (
            <button
              key={i}
              className={page === i ? "current" : ""}
              onClick={() => api.go(i)}
            >
              <Icon />
              {labels[i]}
              {i === 2 && pending > 0 && <b>{pending}</b>}
            </button>
          ))}
        </nav>
        <div className="rail-photo">
          <Photo
            d={
              seed[
                data.prefs.theme === "night"
                  ? 52
                  : data.prefs.theme === "matcha"
                    ? 38
                    : 25
              ]
            }
          />
          <p>好好吃饭，好好生活</p>
        </div>
        <div className="cat">
          <img src={chef} />
          <p>
            好好吃饭，好好生活
            <Heart size={15} fill="currentColor" />
          </p>
        </div>
      </aside>
      <main>
        <header>
          <div className="mobile-logo">
            <Logo />
          </div>
          <h1>
            {titles[page]}
            <svg viewBox="0 0 42 38">
              <path
                d="M6 17 11 4M16 23 31 12M19 33 36 31"
                stroke="#ff9345"
                strokeLinecap="round"
                strokeWidth="5"
              />
            </svg>
          </h1>
          <div className="row">
            <ThemePicker />
            <button
              className="icon sound"
              aria-label={muted ? "开启音效" : "静音"}
              title={muted ? "开启音效" : "静音"}
              onClick={() => {
                if (muted) beep("tick");
                update(
                  { prefs: { ...data.prefs, muted: !muted } },
                  muted ? "音效已开启" : "已静音",
                );
              }}
            >
              {muted ? <VolumeX /> : <Volume2 />}
            </button>
            <button
              className="menu-button"
              onClick={() => {
                api.go(2);
                resetMenu((n) => n + 1);
              }}
            >
              <Utensils />
              今日菜单<b>{data.menu.length}</b>
            </button>
          </div>
        </header>
        {page !== 3 && install.banner}
        {blocked && (
          <p>
            无法读取本地存档，已暂停保存。当前是示例内容，请到「足迹 →
            数据管理」查看恢复说明。
          </p>
        )}
        {!!consumed.length && (
          <div className="use-stock tip between wrap">
            <span>
              本餐用到了{" "}
              {data.pantryItems
                .filter((i) => consumed.includes(i.id))
                .map((i) => i.name)
                .join("、")}
            </span>
            <div className="row">
              <button className="link" onClick={() => consume([])}>
                暂不移除
              </button>
              <button
                className="soft"
                onClick={() => {
                  if (
                    update(
                      stockPatch(
                        data,
                        data.pantryItems.filter(
                          (i) => !consumed.includes(i.id),
                        ),
                      ),
                      "已移出冰箱",
                    )
                  )
                    consume([]);
                }}
              >
                一键消耗
              </button>
            </div>
          </div>
        )}
        {page === 0 ? (
          <Decide
            stamp={stamp}
            fridge={fridge}
            clearance={(ids) =>
              setFridge({ ids, missing: false, urgent: true })
            }
            exitFridge={() => setFridge(undefined)}
          />
        ) : page === 1 ? (
          <Library
            spin={(ids, missing) => {
              api.go(0);
              setFridge({ ids, missing });
            }}
          />
        ) : page === 2 ? (
          <Lists key={menuPage} />
        ) : (
          <Journal key={stamp} install={install.settings} />
        )}
      </main>
      {install.help}
      {active && !draft && <Recipe key={active.id} dish={active} />}
      {draft && <Editor dish={draft} exit={() => setDraft(undefined)} />}
      {confirm && (
        <Modal title="确认一下" close={() => setConfirm(undefined)}>
          <p className="my-4">{confirm.msg}</p>
          <div className="row end">
            <button className="soft" onClick={() => setConfirm(undefined)}>
              取消
            </button>
            <button
              className="primary"
              onClick={() => {
                setConfirm(undefined);
                confirm.action();
              }}
            >
              {confirm.verb}
            </button>
          </div>
        </Modal>
      )}
      {alarms.length > 0 &&
        createPortal(
          <div popover="manual" className="alarms">
            {alarms.map((a) => {
              const sec = Math.max(0, Math.ceil((a.end - now) / 1000));
              return (
                <button
                  key={a.id}
                  aria-label={"取消计时 " + a.name}
                  onClick={() => setAlarms(alarms.filter((x) => x.id !== a.id))}
                >
                  <Clock3 size={16} />
                  {a.name} {Math.floor(sec / 60)}:
                  {String(sec % 60).padStart(2, "0")}
                  <X size={15} />
                </button>
              );
            })}
          </div>,
          layer,
        )}
      {ring.length > 0 && (
        <Modal title="叮！时间到啦" close={() => setRing([])}>
          {ring.map((r, i) => (
            <h3 key={i}>{r}</h3>
          ))}
          <button className="primary w-full mt-4" onClick={() => setRing([])}>
            知道啦
          </button>
        </Modal>
      )}
      {text && (
        <div popover="manual" role="status" className="toast">
          {text}
        </div>
      )}
    </state.Provider>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
if (
  !android &&
  import.meta.env.MODE === "web" &&
  ["http:", "https:"].includes(location.protocol) &&
  "serviceWorker" in navigator
) {
  window.addEventListener(
    "load",
    () => {
      if (!navigator.serviceWorker.controller) {
        navigator.serviceWorker.addEventListener(
          "controllerchange",
          () => {
            const urls = performance
              .getEntriesByType("resource")
              .map((r) => r.name)
              .filter((url) => /\/assets\/(?:in|out)\d+-.+\.webp$/.test(url));
            navigator.serviceWorker.controller?.postMessage({
              type: "seen-covers",
              urls,
            });
          },
          { once: true },
        );
      }
      navigator.serviceWorker
        .register("./sw.js")
        .catch(() => console.warn("离线缓存未启用"));
    },
    { once: true },
  );
}
