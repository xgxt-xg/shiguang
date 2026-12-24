import { useState } from "react";
import { Pencil } from "lucide-react";
import { type PantryItem, zones } from "./model";
import { expiry, pantryDefaults, remaining, stockPatch } from "./store";
import { useApp, Modal, Picks } from "./ui";
const family: Record<string, string[]> = {
  牛肉: ["牛腩", "牛里脊", "牛肉末", "肥牛片"],
  肥牛: ["肥牛片"],
  羊肉: ["羊腩", "羊肉片"],
  鸭肉: ["鸭腿"],
  鸡肉: ["鸡腿肉", "鸡块", "鸡胸肉"],
  鸡腿: ["鸡腿肉"],
  猪肉: ["猪里脊", "猪瘦肉", "五花肉", "猪肉馅", "猪肉末"],
  豆腐: ["北豆腐"],
  河粉: ["鲜河粉"],
  乌冬: ["乌冬面"],
  豆芽: ["绿豆芽"],
  蘑菇: ["口蘑", "白玉菇", "香菇"],
  香菇: ["鲜香菇"],
  蒜苔: ["蒜薹"],
  卷心菜: ["包菜"],
  藕: ["莲藕"],
  螃蟹: ["梭子蟹"],
  青菜: ["空心菜", "西兰花"],
  葱姜蒜: ["葱", "姜", "蒜"],
  鸡翅: ["鸡中翅"],
  鸡胸: ["鸡胸肉"],
  鲜肉: ["猪肉", "瘦肉"],
  鲜虾: ["虾仁"],
  虾: ["鲜虾", "虾仁"],
  绿叶青菜: ["空心菜", "青菜", "油菜"],
  西红柿: ["番茄"],
  马铃薯: ["土豆"],
};
export function foodNames(name: string) {
  return [name, ...(Object.hasOwn(family, name) ? family[name] : [])];
}
export function Inventory() {
  const { data, update } = useApp();
  const [zone, select] = useState("全部"),
    [draft, edit] = useState<PantryItem>(),
    [days, set] = useState("");
  const items = data.pantryItems
    .filter((i) => zone === "全部" || zone === i.zone)
    .sort((a, b) => remaining(a) - remaining(b) || a.addedAt - b.addedAt);
  function save() {
    if (
      !draft ||
      !days.trim() ||
      !Number.isInteger(+days) ||
      Math.abs(+days) > 3650
    )
      return;
    if (
      update(
        stockPatch(
          data,
          data.pantryItems.map((i) =>
            i.id === draft.id ? { ...draft, expiresAt: expiry(+days) } : i,
          ),
        ),
        "已更新库存",
      )
    )
      edit(undefined);
  }
  return (
    <div className="stock stack">
      <Picks options={["全部", ...zones]} value={zone} set={select} />
      {items.length ? (
        <div className="stock-grid">
          {items.map((i) => {
            const left = remaining(i);
            return (
              <button
                key={i.id}
                aria-label={"调整库存 " + i.name}
                className={
                  "stock-item " +
                  (left <= 0 ? "red" : left <= 2 ? "yellow" : "green-light")
                }
                onClick={() => {
                  edit(i);
                  set(String(left));
                }}
              >
                <i />
                <div>
                  <b>{i.name}</b>
                  <small>
                    {i.zone} ·{" "}
                    {left < 0
                      ? "已过期 " + -left + " 天"
                      : left === 0
                        ? "今天到期"
                        : "剩 " + left + " 天"}
                  </small>
                </div>
                <Pencil />
              </button>
            );
          })}
        </div>
      ) : (
        <p>
          {zone === "全部" ? "点选上方食材即可入库。" : zone + "区暂无食材"}
        </p>
      )}
      <small>
        点库存卡可改分区和天数。日期按录入时间估算，仅作提醒，请核对包装和储存情况。已过期请勿食用。
      </small>
      {draft && (
        <Modal title={"管理库存 · " + draft.name} close={() => edit(undefined)}>
          <div className="stack">
            <Picks
              options={zones}
              value={draft.zone}
              set={(z) => {
                edit({ ...draft, zone: z });
                set(
                  String(
                    z === "冷冻"
                      ? 30
                      : z === pantryDefaults(draft.name)[0]
                        ? pantryDefaults(draft.name)[1]
                        : 3,
                  ),
                );
              }}
            />
            <label>
              剩余天数
              <input
                type="number"
                min={-3650}
                max={3650}
                value={days}
                onChange={(e) => set(e.target.value)}
              />
            </label>
            <p>0 表示今天到期，负数表示已过期。更换分区时请重新确认日期。</p>
            <div className="between">
              <button
                className="link"
                onClick={() => {
                  if (
                    update(
                      stockPatch(
                        data,
                        data.pantryItems.filter((i) => i.id !== draft.id),
                      ),
                      "已移出冰箱",
                    )
                  )
                    edit(undefined);
                }}
              >
                移出冰箱
              </button>
              <button
                className="primary"
                disabled={
                  !days.trim() ||
                  !Number.isInteger(+days) ||
                  Math.abs(+days) > 3650
                }
                onClick={save}
              >
                保存库存
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
