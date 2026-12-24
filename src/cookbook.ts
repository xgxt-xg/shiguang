import { type Dish, day, verdicts, cuisines, home, duration } from "./model";
const text = (s: string) =>
  s
    .replace(/[\r\n]+/g, " ")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/([\\*_\[\]])/g, "\\$1");
export function cookbook(dishes: Dish[]) {
  const lines = [
    "# 食光签菜谱书",
    "",
    day() + " · 共 " + dishes.length + " 道",
    "",
    "## 自己做菜",
    "",
  ];
  for (const cuisine of cuisines) {
    const group = dishes.filter((d) => home(d) && d.cuisine === cuisine);
    if (!group.length) continue;
    lines.push("### " + cuisine, "");
    for (const d of group) {
      lines.push(
        "#### " + text(d.name),
        "",
        d.serves +
          " 人份 · " +
          duration(d) +
          " · " +
          d.difficulty +
          " · " +
          d.nutrition +
          " · 人均 ¥" +
          d.price,
        "",
      );
      for (const extra of [false, true]) {
        const parts = d.ingredients
          .filter((i) => i.extra === extra)
          .map((i) => text(i.name) + " " + i.amount + " " + text(i.unit));
        lines.push(
          "**" +
            (extra ? "辅料" : "主料") +
            "**　" +
            (parts.join("、") || "未记录"),
          "",
        );
      }
      lines.push("**分步做法**", "");
      if (!d.steps.length) lines.push("待补充");
      d.steps.forEach((s, i) =>
        lines.push(
          i +
            1 +
            ". " +
            text(s.text) +
            (s.minutes ? "（" + s.minutes + " 分钟）" : ""),
        ),
      );
      lines.push("", "**小贴士**　" + (text(d.note) || "暂无"), "");
      if (d.logs?.length) {
        lines.push("**我的实战日记**", "");
        for (const l of d.logs) {
          lines.push(
            "- " +
              day(new Date(l.time)) +
              " · " +
              verdicts[l.verdict] +
              "　" +
              text(l.note),
          );
          if (l.photo) lines.push("", "  ![实战成品](" + l.photo + ")", "");
        }
        lines.push("");
      }
    }
  }
  lines.push("## 外卖·外出", "");
  for (const d of dishes.filter((d) => !home(d))) {
    lines.push(
      "### " + text(d.name) + (d.blacklisted ? "（已避雷）" : ""),
      "",
      d.cuisine +
        " · " +
        d.nutrition +
        " · 人均 ¥" +
        d.price +
        " · " +
        d.rating +
        " 星",
      "",
      "**店铺**　" + (text(d.shop) || "未记录"),
      "",
      "**点单备注**　" + (text(d.note) || "暂无"),
      "",
    );
  }
  return lines.join("\n");
}
