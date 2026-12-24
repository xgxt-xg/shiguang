import { useState } from "react";
import { Palette, Check } from "lucide-react";
import { themes, type Theme } from "./model";
import { Modal, useApp } from "./ui";
import { seed } from "./seed";
import { Photo } from "./Photos";
export function ThemePicker() {
  const { data, update } = useApp(),
    [open, set] = useState(false);
  return (
    <>
      <button
        className="theme-button soft"
        onClick={() => set(true)}
        aria-label="换风格"
      >
        <Palette />
        <span>换风格</span>
      </button>
      {open && (
        <Modal title="换风格" close={() => set(false)}>
          <div className="themes">
            {(Object.keys(themes) as Theme[]).map((theme, i) => (
              <button
                key={theme}
                data-theme={theme}
                aria-pressed={data.prefs.theme === theme}
                onClick={() => {
                  if (
                    update(
                      { prefs: { ...data.prefs, theme } },
                      "已切换到" + themes[theme],
                    )
                  )
                    set(false);
                }}
              >
                <Photo d={seed[[0, 25, 38, 52][i]]} />
                <span>
                  {themes[theme]}
                  {data.prefs.theme === theme && <Check size={16} />}
                </span>
                <i />
              </button>
            ))}
          </div>
        </Modal>
      )}
    </>
  );
}
