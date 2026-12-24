import { Paged } from "./Paged";
import { useState } from "react";
import {
  FolderHeart,
  Pencil,
  Trash2,
  Plus,
  Copy,
  BookmarkCheck,
} from "lucide-react";
import {
  type Collection,
  type Order,
  type MealTemplate,
  uid,
  toggle,
  home,
  portions,
} from "./model";
import { merge } from "./store";
import { Modal, Food, Tick, useApp } from "./ui";
export function Collections({
  clear,
  quick,
  saved,
}: {
  clear: (id: string) => void;
  quick?: boolean;
  saved?: (id: string) => void;
}) {
  const { data, update, ask, toast } = useApp();
  const [open, set] = useState(false),
    [draft, edit] = useState<Collection>(),
    [q, search] = useState("");
  const close = () => {
    edit(undefined);
    search("");
    set(false);
  };
  const shown = data.dishes.filter((d) =>
    d.name.toLowerCase().includes(q.trim().toLowerCase()),
  );
  function save() {
    if (!draft?.name.trim()) return toast("请给分组起个名字");
    const next = {
      ...draft,
      name: draft.name.trim(),
      emoji: draft.emoji.trim() || "🍴",
    };
    if (
      update(
        {
          collections: [
            next,
            ...data.collections.filter((c) => c.id !== next.id),
          ],
        },
        "分组已保存，首页可按分组抽取",
      )
    ) {
      saved?.(next.id);
      close();
    }
  }
  return (
    <>
      <button
        className={quick ? "link manage-quick" : "soft"}
        onClick={() => set(true)}
      >
        {quick ? (
          <>
            <Plus />
            新建/管理
          </>
        ) : (
          <>
            <FolderHeart />
            管理分组
          </>
        )}
      </button>
      {open && (
        <Modal wide title={draft ? "编辑分组" : "我的分组"} close={close}>
          <div className="stack">
            {draft ? (
              <>
                <div className="row">
                  <label className="w-20">
                    图标
                    <input
                      value={draft.emoji}
                      maxLength={8}
                      onChange={(e) =>
                        edit({ ...draft, emoji: e.target.value })
                      }
                    />
                  </label>
                  <label className="flex-1">
                    分组名称
                    <input
                      placeholder="比如周五小聚"
                      value={draft.name}
                      maxLength={24}
                      onChange={(e) => edit({ ...draft, name: e.target.value })}
                    />
                  </label>
                </div>
                <input
                  placeholder="搜索要加入的菜品"
                  value={q}
                  onChange={(e) => search(e.target.value)}
                />
                <div className="between">
                  <b>已选 {draft.dishIds.length} 道</b>
                  <div className="row">
                    <button
                      className="link"
                      onClick={() =>
                        edit({
                          ...draft,
                          dishIds: [
                            ...new Set([
                              ...draft.dishIds,
                              ...shown.map((d) => d.id),
                            ]),
                          ],
                        })
                      }
                    >
                      全选当前
                    </button>
                    <button
                      className="link"
                      onClick={() =>
                        edit({
                          ...draft,
                          dishIds: draft.dishIds.filter(
                            (id) => !shown.some((d) => d.id === id),
                          ),
                        })
                      }
                    >
                      移除当前
                    </button>
                  </div>
                </div>
                <div className="group-grid" key={q}>
                  <Paged items={shown} key={q}>
                    {(d) => (
                      <button
                        key={d.id}
                        aria-pressed={draft.dishIds.includes(d.id)}
                        onClick={() =>
                          edit({
                            ...draft,
                            dishIds: toggle(draft.dishIds, d.id),
                          })
                        }
                      >
                        <Tick done={draft.dishIds.includes(d.id)} />
                        <Food d={d} size={34} />
                        {d.name}
                      </button>
                    )}
                  </Paged>
                </div>
                <button className="primary" onClick={save}>
                  保存分组
                </button>
              </>
            ) : (
              <>
                <button
                  className="primary"
                  onClick={() =>
                    edit({ id: uid(), emoji: "🍴", name: "", dishIds: [] })
                  }
                >
                  <Plus />
                  新建分组
                </button>
                {data.collections.map((c) => (
                  <div className="between line" key={c.id}>
                    <button className="row" onClick={() => edit(c)}>
                      <span>
                        {c.emoji} {c.name} · {c.dishIds.length} 道
                      </span>
                      <Pencil />
                    </button>
                    <button
                      aria-label={"删除分组 " + c.name}
                      className="icon"
                      onClick={() =>
                        ask(
                          "删除该分组？菜品会留在美食库中。",
                          () => {
                            if (
                              update(
                                {
                                  collections: data.collections.filter(
                                    (x) => x.id !== c.id,
                                  ),
                                },
                                "已删除分组",
                              )
                            )
                              clear(c.id);
                          },
                          "删除分组",
                        )
                      }
                    >
                      <Trash2 />
                    </button>
                  </div>
                ))}
              </>
            )}
          </div>
        </Modal>
      )}
    </>
  );
}
export function Templates({
  orders,
  chef,
}: {
  orders?: Order[];
  chef?: string;
}) {
  const { data, update, ask, toast } = useApp();
  const [open, set] = useState(false),
    [name, title] = useState(""),
    [note, comment] = useState(""),
    [sync, check] = useState(false);
  const close = () => set(false);
  const save = () => {
    if (!name.trim()) return toast("请填写套餐名称");
    const items = orders!
      .filter((o) => data.dishes.some((d) => d.id === o.id))
      .map(({ id, count }) => ({ id, count }));
    if (!items.length) return toast("没有仍在库的菜品");
    const template = { id: uid(), name: name.trim(), items, note: note.trim() };
    if (update({ templates: [template, ...data.templates] }, "已存为常用套餐"))
      close();
  };
  function apply(t: MealTemplate) {
    const batches = t.items.flatMap((i) => {
      const dish = data.dishes.find((x) => x.id === i.id);
      return dish && home(dish) && dish.ingredients.length
        ? [{ dish, parts: portions(dish, i.count) }]
        : [];
    });
    const add = sync && batches.length > 0;
    const run = () => {
      if (
        update(
          {
            menu: t.items,
            chef: t.note || "",
            ...(add ? { shopping: merge(data.shopping, batches) } : {}),
          },
          add ? "已载入并汇总食材" : "已载入套餐",
        )
      )
        close();
    };
    if (data.menu.length)
      ask("用套餐替换当前菜单？已有的买菜清单会保留。", run, "替换菜单");
    else run();
  }
  return (
    <>
      <button
        className={orders ? "link" : "soft"}
        onClick={() => {
          title("");
          comment(chef || "");
          set(true);
        }}
      >
        {orders ? (
          <>
            <BookmarkCheck />
            存为常用套餐
          </>
        ) : (
          <>
            <Copy />
            套用套餐模板
          </>
        )}
      </button>
      {open && (
        <Modal title={orders ? "存为常用套餐" : "套用套餐模板"} close={close}>
          <div className="stack">
            {orders ? (
              <>
                <label>
                  套餐名称
                  <input
                    value={name}
                    maxLength={32}
                    placeholder="给这一桌菜起个名字"
                    onChange={(e) => title(e.target.value)}
                  />
                </label>
                <label>
                  备注 / 掌勺人
                  <input
                    value={note}
                    onChange={(e) => comment(e.target.value)}
                  />
                </label>
                <p>保留每道菜的份量，已从美食库删除的菜品将跳过。</p>
                <button className="primary" onClick={save}>
                  保存套餐
                </button>
              </>
            ) : (
              <>
                <button
                  className="link"
                  aria-pressed={sync}
                  onClick={() => check(!sync)}
                >
                  <Tick done={sync} />
                  同步汇总买菜清单
                </button>
                {!data.templates.length && (
                  <p>在今日菜单或饮食日历里收藏一桌菜吧。</p>
                )}
                {data.templates.map((t) => (
                  <div className="tip stack" key={t.id}>
                    <div className="between">
                      <h3>{t.name}</h3>
                      <button
                        className="icon"
                        aria-label={"删除套餐 " + t.name}
                        onClick={() =>
                          ask(
                            "删除套餐模板「" + t.name + "」？",
                            () =>
                              update(
                                {
                                  templates: data.templates.filter(
                                    (i) => i.id !== t.id,
                                  ),
                                },
                                "已删除套餐",
                              ),
                            "删除",
                          )
                        }
                      >
                        <Trash2 />
                      </button>
                    </div>
                    <p>
                      {t.items
                        .map(
                          (o) =>
                            data.dishes.find((d) => d.id === o.id)?.name +
                            " × " +
                            o.count +
                            "人份",
                        )
                        .join("、")}
                    </p>
                    {t.note && <small>{t.note}</small>}
                    <button className="primary" onClick={() => apply(t)}>
                      载入菜单
                    </button>
                  </div>
                ))}
              </>
            )}
          </div>
        </Modal>
      )}
    </>
  );
}
