import {
  createContext,
  useContext,
  useState,
  useEffect,
  useRef,
  type ReactNode,
} from "react";
import { X, Check, Clipboard, ChefHat, Bike, Heart } from "lucide-react";
import { type Data, type Dish, home } from "./model";
import type { Batch } from "./store";
import { useCover } from "./Photos";
import faces from "./emoji.json";
import chef from "./chef.png";
export const state = createContext<{
  data: Data;
  blocked: boolean;
  update: (d: Partial<Data>, msg?: string) => boolean;
  toast: (msg: string) => void;
  ask: (msg: string, action: () => void, verb?: string) => void;
  view: (dish: Dish) => void;
  edit: (dish: Dish) => void;
  close: () => void;
  add: (dishes: Dish[], count?: number, buy?: boolean) => void;
  buy: (batches: Batch[]) => void;
  eat: (dishes?: Dish[]) => void;
  favorite: (d: Dish) => void;
  sound: (event: "tick" | "win" | "start") => void;
  timer: (name: string, min: number) => void;
  go: (i: number) => void;
}>(null!);
export const useApp = () => useContext(state);
export function face(emoji: string) {
  return (faces as Record<string, string>)[emoji.replace(/\ufe0f/g, "")];
}
function DishCover({ d }: { d: Dish }) {
  const { src, onError } = useCover(d);
  return (
    <img
      onError={onError}
      loading={import.meta.env.MODE === "web" ? "lazy" : "eager"}
      className="cover"
      src={src}
      alt=""
    />
  );
}
export function Food({
  d,
  e,
  size = 36,
}: {
  d?: Dish;
  e?: string;
  size?: number;
}) {
  const icon = d?.emoji || e || "🍳",
    src = d ? "" : face(icon);
  return (
    <span
      className="food"
      aria-hidden
      style={{ width: size, height: size, fontSize: size * 0.85 }}
    >
      {d ? (
        <DishCover d={d} />
      ) : src ? (
        <img
          loading={import.meta.env.MODE === "web" ? "lazy" : "eager"}
          src={src}
          alt=""
        />
      ) : (
        icon
      )}
    </span>
  );
}
export function Kind({ dish }: { dish: Dish }) {
  return (
    <span className={"kind " + (home(dish) ? "green" : "coral")}>
      {home(dish) ? <ChefHat /> : <Bike />}
      {dish.kind}
    </span>
  );
}
export function Fav({ dish }: { dish: Dish }) {
  const { favorite } = useApp();
  return (
    <button
      className={"icon fav " + (dish.favorite ? "liked" : "")}
      aria-label={dish.favorite ? "取消收藏" : "收藏"}
      aria-pressed={dish.favorite}
      onClick={() => favorite(dish)}
    >
      <Heart fill={dish.favorite ? "currentColor" : "none"} />
    </button>
  );
}
export function Empty({ children }: { children: ReactNode }) {
  return (
    <div className="empty">
      <img src={chef} />
      {children}
    </div>
  );
}
export function Modal({
  title,
  close,
  children,
  wide = false,
  cls = "",
}: {
  title: string;
  close: () => void;
  children: ReactNode;
  wide?: boolean;
  cls?: string;
}) {
  const el = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const item = el.current!;
    item.showModal();
    return () => item.close();
  }, []);
  return (
    <dialog
      className={(wide ? "wide " : "") + cls}
      ref={el}
      onCancel={(ev) => {
        ev.stopPropagation();
        ev.preventDefault();
        close();
      }}
      onClick={(ev) => {
        if (ev.target === el.current) close();
      }}
      aria-label={title}
    >
      <section>
        <div className="modal-top">
          <h2>{title}</h2>
          <button className="icon" aria-label="关闭" onClick={close}>
            <X />
          </button>
        </div>
        <div className="modal-content">{children}</div>
      </section>
    </dialog>
  );
}
export function Picks<T extends string>({
  options,
  value,
  set,
  labels,
}: {
  options: readonly T[];
  value: T;
  set: (x: T) => void;
  labels?: ReactNode[];
}) {
  return (
    <div className="picks">
      {options.map((op, i) => (
        <button
          key={op}
          className={value === op ? "on" : ""}
          aria-pressed={value === op}
          onClick={() => set(op)}
        >
          {labels?.[i] || op}
        </button>
      ))}
    </div>
  );
}
export function Tick({ done }: { done: boolean }) {
  return (
    <span className={"tick " + (done ? "checked" : "")}>
      {done && <Check size={14} />}
    </span>
  );
}
let audio: AudioContext | undefined;
export function beep(event: "tick" | "win" | "start" | "ring") {
  try {
    const ctx = (audio ??= new AudioContext());
    if (ctx.state === "suspended") void ctx.resume();
    const notes =
      event === "tick"
        ? [800]
        : event === "win"
          ? [523, 659, 784, 1047]
          : event === "ring"
            ? [880, 1175, 880, 1175, 880, 1175]
            : [];
    notes.forEach((n, i) => {
      const osc = ctx.createOscillator(),
        g = ctx.createGain(),
        t = ctx.currentTime + i * (event === "ring" ? 0.25 : 0.105),
        tick = event === "tick";
      osc.frequency.value = n;
      osc.type = tick ? "triangle" : "sine";
      if (tick) osc.frequency.exponentialRampToValueAtTime(250, t + 0.035);
      g.gain.setValueAtTime(0.001, t);
      g.gain.exponentialRampToValueAtTime(tick ? 0.11 : 0.16, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + (tick ? 0.04 : 0.38));
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.4);
    });
  } catch {}
}
export function CopyOrder({ dish: d }: { dish: Dish }) {
  const { toast } = useApp();
  const [manual, show] = useState("");
  async function copy() {
    const text =
      (d.shop ? d.shop + " · " : "") +
      d.name +
      (d.note ? "（备注：" + d.note + "）" : "");
    try {
      await navigator.clipboard.writeText(text);
      toast("已复制点单信息");
    } catch {
      show(text);
    }
  }
  return (
    <>
      <button className="link" onClick={copy}>
        <Clipboard />
        复制店名与备注
      </button>
      {manual && (
        <Modal title="请手动复制点单信息" close={() => show("")}>
          <textarea
            autoFocus
            readOnly
            rows={5}
            value={manual}
            onFocus={(e) => e.target.select()}
          />
        </Modal>
      )}
    </>
  );
}
