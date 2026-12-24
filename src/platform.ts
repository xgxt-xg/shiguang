import { Capacitor } from "@capacitor/core";
import { useEffect, useRef } from "react";
import type { MouseEvent } from "react";

export const android =
  Capacitor.isNativePlatform() && Capacitor.getPlatform() === "android";
export const embedded =
  !android && /MicroMessenger|QQ\//i.test(navigator.userAgent);
export const guide =
  "请点右上角「···」选择在默认浏览器打开，即可安装到桌面或保存图片";
type Notify = (msg: string) => void;

export function useAndroidBack(home: () => boolean, notify: Notify) {
  const actions = useRef({ home, notify });
  actions.current = { home, notify };
  useEffect(() => {
    if (!android) return;
    let disposed = false,
      lastPress = 0;
    const listener = import("@capacitor/app")
      .then(({ App }) => {
        if (disposed) return;
        return App.addListener("backButton", () => {
          const dialog = Array.from(
            document.querySelectorAll<HTMLDialogElement>("dialog[open]"),
          ).at(-1);
          if (dialog) {
            lastPress = 0;
            // Use the same React cleanup and cancellation path as Escape.
            dialog.dispatchEvent(new Event("cancel", { cancelable: true }));
          } else if (actions.current.home()) {
            lastPress = 0;
          } else if (lastPress && Date.now() - lastPress < 2000) {
            lastPress = 0;
            void App.exitApp().catch(() =>
              actions.current.notify("请用系统手势返回桌面"),
            );
          } else {
            lastPress = Date.now();
            actions.current.notify("再按一次返回键退出食光签");
          }
        });
      })
      .catch(() => actions.current.notify("系统返回键暂不可用"));
    return () => {
      disposed = true;
      void listener.then((h) => h?.remove()).catch(() => {});
    };
  }, []);
}

let sharing = false;
async function share(
  name: string,
  data: string,
  image: boolean,
  notify: Notify,
) {
  if (sharing) return;
  sharing = true;
  try {
    const [{ Filesystem, Directory, Encoding }, { Share }] = await Promise.all([
      import("@capacitor/filesystem"),
      import("@capacitor/share"),
    ]);
    const { uri } = await Filesystem.writeFile({
      path: "exports/" + Date.now() + "-" + name,
      directory: Directory.Cache,
      recursive: true,
      data: image ? data.slice(data.indexOf(",") + 1) : data,
      ...(image ? {} : { encoding: Encoding.UTF8 }),
    });
    await Share.share({
      title: name,
      dialogTitle: "保存或分享 · " + name,
      files: [uri],
    });
  } catch (e) {
    notify(
      e instanceof Error && /cancel/i.test(e.message)
        ? "已取消分享"
        : "分享未完成，请检查可用空间和接收应用后重试",
    );
  } finally {
    sharing = false;
  }
}

export function saveImage(
  event: MouseEvent<HTMLAnchorElement>,
  notify: Notify,
) {
  if (!android && !embedded) return;
  event.preventDefault();
  if (embedded) return notify(guide);
  const { download, href } = event.currentTarget;
  void share(download, href, true, notify);
}

export function saveText(
  name: string,
  text: string,
  mime: string,
  message: string,
  notify: Notify,
) {
  if (embedded) return notify(guide);
  if (android) return void share(name, text, false, notify);
  const url = URL.createObjectURL(new Blob([text], { type: mime }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  notify(message);
}
