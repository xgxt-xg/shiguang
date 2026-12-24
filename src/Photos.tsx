import { type Dish } from "./model";
import { seed } from "./seed";
const assets = import.meta.glob<string>("./covers/*.webp", {
  import: "default",
  eager: true,
});
const file = (id: string) => assets["./covers/" + id + ".webp"];
const fallback: Record<Dish["category"], string> = {
  荤菜: "in3",
  素菜: "in30",
  主食: "in16",
  汤羹: "in14",
  饮品: "in22",
};
export function suggested(d: Dish) {
  if (d.cover && file(d.cover)) return d.cover;
  const match =
    seed.find((x) => x.name === d.name) || seed.find((x) => x.id === d.id);
  if (match) return match.id;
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
export function Photo({ d }: { d: Dish }) {
  return (
    <img
      alt=""
      loading={import.meta.env.MODE === "web" ? "lazy" : "eager"}
      draggable={false}
      className="dish-photo"
      src={photo(d)}
      onError={(e) => {
        e.currentTarget.src = localPhoto(d);
      }}
    />
  );
}
export function Gallery({ d, pick }: { d: Dish; pick: (id: string) => void }) {
  return (
    <details className="gallery">
      <summary>从内置高质感美食封面挑选</summary>
      <div>
        {seed.map((x) => (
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
        ))}
      </div>
    </details>
  );
}
