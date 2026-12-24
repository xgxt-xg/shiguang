import { useState } from "react";
import { Heart, FolderPlus, Tags, Trash2 } from "lucide-react";
import { tags, toggle, uid } from "./model";
import { useApp, Modal, Tick } from "./ui";
import { removeDishes } from "./store";
export function Batch({
  ids,
  select,
  shown,
}: {
  ids: string[];
  select: (v?: string[]) => void;
  shown: string[];
}) {
  const { data, update, ask } = useApp();
  const [panel, open] = useState(""),
    [chosen, pick] = useState<string[]>([]),
    [name, title] = useState("");
  const finish = (ok: boolean) => {
    if (ok) select(undefined);
  };
  const matches = new Set(ids);
  const disabled = !ids.length;
  function favorite(on: boolean) {
    finish(
      update(
        {
          dishes: data.dishes.map((d) =>
            matches.has(d.id) ? { ...d, favorite: on } : d,
          ),
        },
        on ? "已批量收藏" : "已取消收藏",
      ),
    );
  }
  function group(id?: string) {
    const collections = id
      ? data.collections.map((c) =>
          c.id === id
            ? { ...c, dishIds: [...new Set([...c.dishIds, ...ids])] }
            : c,
        )
      : [
          { id: uid(), name: name.trim(), emoji: "🍴", dishIds: ids },
          ...data.collections,
        ];
    finish(update({ collections }, "已加入分组"));
  }
  function label() {
    finish(
      update(
        {
          dishes: data.dishes.map((d) =>
            matches.has(d.id)
              ? { ...d, tags: [...new Set([...d.tags, ...chosen])] }
              : d,
          ),
        },
        "已更新标签",
      ),
    );
  }
  return (
    <div className="paper batch">
      <div className="between">
        <b>已选 {ids.length} 道</b>
        <div className="row">
          <button
            className="link"
            onClick={() => select([...new Set([...ids, ...shown])])}
          >
            全选当前
          </button>
          <button className="link muted" onClick={() => select()}>
            取消
          </button>
        </div>
      </div>
      <div className="batch-buttons">
        <button
          className="soft"
          disabled={disabled}
          onClick={() => open("加入分组")}
        >
          <FolderPlus />
          加入分组
        </button>
        <button
          className="soft"
          disabled={disabled}
          onClick={() => open("批量打标签")}
        >
          <Tags />
          批量打标签
        </button>
        <button
          className="soft"
          disabled={disabled}
          onClick={() => favorite(true)}
        >
          <Heart />
          收藏
        </button>
        <button
          className="soft"
          disabled={disabled}
          onClick={() => favorite(false)}
        >
          取消收藏
        </button>
        <button
          className="soft danger"
          disabled={disabled}
          onClick={() =>
            ask(
              "删除选中的 " +
                ids.length +
                " 道菜？同时从今日菜单、分组、套餐和周计划中移除。历史记录保留，此操作无法撤销。",
              () => finish(update(removeDishes(data, ids), "已批量删除")),
              "确认删除",
            )
          }
        >
          <Trash2 />
          批量删除
        </button>
      </div>
      {panel && (
        <Modal title={panel} close={() => open("")}>
          <div className="stack">
            {panel === "加入分组" ? (
              <>
                <div className="row">
                  <input
                    placeholder="新分组名称"
                    maxLength={24}
                    value={name}
                    onChange={(e) => title(e.target.value)}
                  />
                  <button
                    className="soft"
                    disabled={!name.trim()}
                    onClick={() => group()}
                  >
                    新建并加入
                  </button>
                </div>
                {data.collections.map((c) => (
                  <button
                    className="soft"
                    key={c.id}
                    onClick={() => group(c.id)}
                  >
                    {c.emoji} {c.name}
                  </button>
                ))}
              </>
            ) : (
              <>
                <div className="chips">
                  {[...tags.flat(), ...data.prefs.customTags].map((t) => (
                    <button
                      key={t}
                      className={"chip " + (chosen.includes(t) ? "active" : "")}
                      aria-pressed={chosen.includes(t)}
                      onClick={() => pick(toggle(chosen, t))}
                    >
                      <Tick done={chosen.includes(t)} />
                      {t}
                    </button>
                  ))}
                </div>
                <button
                  className="primary"
                  disabled={!chosen.length}
                  onClick={label}
                >
                  添加标签
                </button>
              </>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}
