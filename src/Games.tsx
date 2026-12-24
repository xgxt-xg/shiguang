import { useEffect, useState, useRef } from "react";
import {
  Lock,
  LockOpen,
  Heart,
  X,
  Dices,
  ShoppingBasket,
  Users,
  RefreshCw,
} from "lucide-react";
import { type Dish, home, toggle } from "./model";
import { Poster } from "./Poster";
import { Photo } from "./Photos";
import { choose } from "./store";
import { useApp, Food, Empty, Kind, Picks } from "./ui";
type Props = { pool: Dish[]; onWin: (d: Dish) => void };
const templates = {
  两菜一汤: ["荤菜", "素菜", "汤羹 / 主食"],
  "1荤1素": ["荤菜", "素菜"],
  "主食+饮品": ["主食", "饮品"],
};
export function Slots({ pool }: { pool: Dish[] }) {
  const { view, add, sound } = useApp();
  const [type, set] = useState<keyof typeof templates>("两菜一汤");
  const [locks, lock] = useState<number[]>([]),
    [items, show] = useState<(Dish | undefined)[]>([]),
    [rolling, roll] = useState(-1);
  const columns = templates[type];
  function draw(list: (Dish | undefined)[], fixed: number[]) {
    return columns.map((c, i) => {
      if (fixed.includes(i)) return list[i];
      const matches = pool.filter((d) => c.includes(d.category)),
        cooks = matches.filter(home);
      return choose(cooks.length ? cooks : matches)[0] as Dish | undefined;
    });
  }
  useEffect(() => {
    lock([]);
    show(draw([], []));
    roll(-1);
  }, [type, pool]);
  useEffect(() => {
    if (rolling < 0) return;
    const id = setTimeout(
      () => {
        sound("tick");
        show(draw(items, locks));
        if (rolling >= 12) {
          roll(-1);
          sound("win");
        } else roll(rolling + 1);
      },
      45 + rolling * 6,
    );
    return () => clearTimeout(id);
  }, [rolling]);
  const result = items.filter((d): d is Dish => !!d);
  return (
    <div className="game">
      <h2>摇一摇，凑一桌</h2>
      <Picks
        options={Object.keys(templates) as (keyof typeof templates)[]}
        value={type}
        set={set}
      />
      <div className="columns">
        {columns.map((c, i) => {
          const d = items[i],
            fixed = locks.includes(i);
          return (
            <div className={"reel " + (fixed ? "fixed-reel" : "")} key={c}>
              <h4>{c}</h4>
              <button
                className={rolling >= 0 && !fixed ? "rolling" : ""}
                disabled={!d || rolling >= 0}
                onClick={() => d && view(d)}
              >
                {d ? (
                  <>
                    <Food key={rolling} d={d} size={64} />
                    {d.name}
                  </>
                ) : (
                  "暂无候选"
                )}
              </button>
              <button
                className="link"
                disabled={!d || rolling >= 0}
                aria-pressed={fixed}
                onClick={() => lock(toggle(locks, i))}
              >
                {fixed ? <Lock /> : <LockOpen />}
                {fixed ? "已锁定" : "锁定"}
              </button>
            </div>
          );
        })}
      </div>
      <p>
        {result.length < columns.length
          ? "有一栏没找到菜，试试放宽筛选条件"
          : "喜欢哪道就锁住它，其余的再摇一次"}
      </p>
      <button
        className="primary"
        disabled={rolling >= 0 || locks.length === columns.length}
        onClick={() => {
          sound("start");
          roll(0);
        }}
      >
        <Dices />
        {rolling >= 0 ? "摇呀摇…" : "摇一摇"}
      </button>
      <button
        className="soft"
        disabled={rolling >= 0 || result.length !== columns.length}
        onClick={() => add(result, undefined, true)}
      >
        <ShoppingBasket />
        整套加入菜单{result.some(home) && "并汇总食材"}
      </button>
    </div>
  );
}
export function Cards({ pool, onWin }: Props) {
  const { view, update, sound, add } = useApp();
  const [pair, mode] = useState("单人盲选"),
    dual = pair === "双人默契";
  const [names, name] = useState(["我", "TA"]),
    [stage, set] = useState("ready"),
    [deck, deal] = useState<Dish[]>([]),
    [index, at] = useState(0),
    [likes, like] = useState<Dish[]>([]),
    [first, save] = useState<Dish[]>([]),
    [fallback, compromise] = useState(false);
  const [dx, drag] = useState(0),
    start = useRef<number | null>(null);
  const reset = () => {
    set("ready");
    at(0);
    like([]);
    save([]);
    compromise(false);
    drag(0);
  };
  useEffect(reset, [pool, pair]);
  const title = (i: number) => names[i].trim() || ["我", "TA"][i];
  const d = deck[index];
  function vote(yes: boolean) {
    const chosen = yes ? [...likes, d] : likes;
    if (index + 1 < deck.length) {
      like(chosen);
      at(index + 1);
    } else if (dual && stage === "one") {
      save(chosen);
      like([]);
      at(0);
      set("pass");
    } else {
      if (dual) {
        const both = chosen.filter((x) => first.includes(x)),
          union = [...new Set([...chosen, ...first])];
        compromise(!both.length);
        like(both.length ? both : choose(union.length ? union : deck));
        update({ paired: true });
      } else like(chosen);
      sound("win");
      set("done");
    }
  }
  return (
    <div className="game">
      {stage === "ready" ? (
        <>
          <Picks options={["单人盲选", "双人默契"]} value={pair} set={mode} />
          <div className="intro">
            <Food e={dual ? "💌" : "🍙"} size={88} />
            <h2>{dual ? "测测你们的美食默契" : "听听胃的第一直觉"}</h2>
            <p>
              {dual
                ? "轮流选择同一组美食，最后揭晓共同心动"
                : "向右滑喜欢，向左滑跳过，从心动池里抽一道"}
            </p>
          </div>
          {dual && (
            <div className="row">
              {names.map((n, i) => (
                <label key={i}>
                  玩家 {i + 1}
                  <input
                    value={n}
                    maxLength={12}
                    onChange={(e) =>
                      name(names.map((v, k) => (k === i ? e.target.value : v)))
                    }
                  />
                </label>
              ))}
            </div>
          )}
          <button
            className="primary"
            onClick={() => {
              deal(choose(pool, dual ? 10 : pool.length));
              set("one");
            }}
          >
            开始盲选 · {Math.min(pool.length, dual ? 10 : pool.length)} 道
          </button>
        </>
      ) : stage === "pass" ? (
        <>
          <Users size={64} />
          <h2>请把手机交给「{title(1)}」</h2>
          <p>上一位的答案已经悄悄收好啦</p>
          <button className="primary" onClick={() => set("two")}>
            我是{title(1)}，开始选择
          </button>
        </>
      ) : stage === "done" ? (
        <>
          <h2>
            {dual
              ? fallback
                ? "口味各有千秋，试试折中方案"
                : "双人默契交集"
              : likes.length
                ? "我的心动池"
                : "今天有点挑嘴哦"}
          </h2>
          <div className="chips justify-center">
            {likes.map((x) => (
              <button key={x.id} className="chip" onClick={() => view(x)}>
                <Food d={x} size={24} />
                {x.name}
              </button>
            ))}
          </div>
          {likes.length > 0 && (
            <>
              <button
                className="primary"
                onClick={() => onWin(choose(likes)[0])}
              >
                随机选一道
              </button>
              {dual && !fallback && (
                <Poster
                  kind="duo"
                  dishes={likes}
                  caption={
                    title(0) +
                    " × " +
                    title(1) +
                    "  ·  " +
                    deck.length +
                    " 道中共同选了 " +
                    likes.length +
                    " 道"
                  }
                />
              )}
              <button className="link" onClick={() => add(likes)}>
                全部加入今日菜单
              </button>
            </>
          )}
          <button className="soft" onClick={reset}>
            重新盲选
          </button>
        </>
      ) : (
        d && (
          <>
            <h3>
              {dual
                ? title(stage === "one" ? 0 : 1) + " 的回合"
                : "左滑跳过，右滑喜欢"}{" "}
              · {index + 1} / {deck.length}
            </h3>
            <div
              className="swipe scenic"
              key={index + "-" + stage}
              style={{
                background: d.color,
                transform:
                  "translateX(" + dx + "px) rotate(" + dx / 16 + "deg)",
              }}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                start.current = e.clientX;
              }}
              onPointerMove={(e) => {
                if (start.current !== null) drag(e.clientX - start.current);
              }}
              onPointerCancel={() => {
                start.current = null;
                drag(0);
              }}
              onPointerUp={(e) => {
                if (start.current !== null) {
                  const x = e.clientX - start.current;
                  if (Math.abs(x) > 52) vote(x > 0);
                }
                start.current = null;
                drag(0);
              }}
            >
              <Photo d={d} />
              <h2>{d.name}</h2>
              <Kind dish={d} />
              <p>
                {d.tags.slice(-2).join(" · ")} · ¥{d.price}/人
              </p>
            </div>
            <div className="row">
              <button className="soft" onClick={() => vote(false)}>
                <X />
                跳过
              </button>
              <button className="primary" onClick={() => vote(true)}>
                <Heart />
                喜欢
              </button>
            </div>
          </>
        )
      )}
      {stage !== "done" && stage !== "ready" && (
        <button className="link muted" onClick={reset}>
          退出本局
        </button>
      )}
    </div>
  );
}
export function Battle({ pool, onWin }: Props) {
  const [round, set] = useState<Dish[]>([]),
    [idx, at] = useState(0),
    [winners, win] = useState<Dish[]>([]),
    [champ, crown] = useState<Dish>();
  const reset = () => {
    set(choose(pool, pool.length >= 8 ? 8 : pool.length >= 4 ? 4 : 2));
    at(0);
    win([]);
    crown(undefined);
  };
  useEffect(reset, [pool]);
  const pick = (d: Dish) => {
    const next = [...winners, d];
    if (idx + 2 < round.length) {
      win(next);
      at(idx + 2);
    } else if (next.length === 1) {
      crown(d);
      onWin(d);
    } else {
      set(next);
      win([]);
      at(0);
    }
  };
  if (pool.length < 2) return <Empty>至少需要两道菜才好对决哦</Empty>;
  return (
    <div className="game">
      <h2>
        {champ
          ? "今日冠军"
          : round.length === 8
            ? "八强赛"
            : round.length === 4
              ? "半决赛"
              : "决赛"}
      </h2>
      {champ ? (
        <button className="reel" onClick={() => onWin(champ)}>
          <Food d={champ} size={92} />
          {champ.name}
        </button>
      ) : (
        <>
          <p>
            第 {idx / 2 + 1} / {round.length / 2} 场 · 点选更想吃的那一道
          </p>
          <div className="columns battle">
            {round.slice(idx, idx + 2).map((x) => (
              <button
                key={x.id}
                className="reel"
                style={{ borderBottomColor: x.color }}
                onClick={() => pick(x)}
              >
                <Food d={x} size={88} />
                <h3>{x.name}</h3>
                <Kind dish={x} />
              </button>
            ))}
            <strong>VS</strong>
          </div>
        </>
      )}
      <button className="soft" onClick={reset}>
        <RefreshCw />
        重新抽签
      </button>
    </div>
  );
}
