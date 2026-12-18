import type { RefObject } from "preact";
import { useRef, useState } from "preact/hooks";
import { parseLocalDateTimeValue, toLocalDateTimeValue } from "../state/dates";

export function Composer(props: {
  composerRef: RefObject<HTMLDivElement | null>;
  locked: boolean;
  onToggleLock: () => void;
  onAdd: (text: string, customTs?: number) => void;
}) {
  const [text, setText] = useState("");
  const [customDateTime, setCustomDateTime] = useState("");
  const [maxDateTime, setMaxDateTime] = useState(() =>
    toLocalDateTimeValue(Date.now()),
  );
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const dtInputRef = useRef<HTMLInputElement>(null);

  const canSend = !props.locked && text.trim().length > 0;

  const resizeTextarea = (el: HTMLTextAreaElement) => {
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  };

  const refreshMax = () => {
    setMaxDateTime(toLocalDateTimeValue(Date.now()));
  };

  const openPicker = () => {
    refreshMax();
    const input = dtInputRef.current;
    if (!input) return;
    try {
      input.showPicker?.();
    } catch {
      input.focus();
    }
  };

  const handleSubmit = () => {
    if (!canSend) return;
    let customTs: number | undefined;
    if (customDateTime) {
      const parsed = parseLocalDateTimeValue(customDateTime);
      if (parsed !== null) customTs = parsed;
    }

    props.onAdd(text, customTs);
    setText("");
    setCustomDateTime("");

    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.focus();
    }
  };

  return (
    <div
      class={`composer${props.locked ? " is-locked" : ""}`}
      ref={props.composerRef}
    >
      <div class="composer-in">
        <div class="composer-box">
          <textarea
            ref={textareaRef}
            class="composer-input"
            rows={2}
            value={text}
            placeholder={
              props.locked ? "Journal locked" : "Write a journal note..."
            }
            aria-label="Journal note"
            disabled={props.locked}
            readOnly={props.locked}
            aria-disabled={props.locked}
            onInput={(e) => {
              if (props.locked) return;
              const el = e.target as HTMLTextAreaElement;
              setText(el.value);
              resizeTextarea(el);
            }}
          />
          <div class="composer-row">
            <div class="composer-left">
              <div class="dt-picker">
                {customDateTime ? (
                  <div class="dt-selected">
                    <input
                      ref={dtInputRef}
                      type="datetime-local"
                      class="dt-input"
                      value={customDateTime}
                      max={maxDateTime}
                      disabled={props.locked}
                      aria-label="Entry date and time"
                      onFocus={refreshMax}
                      onPointerDown={refreshMax}
                      onInput={(e) =>
                        setCustomDateTime((e.target as HTMLInputElement).value)
                      }
                    />
                    <button
                      type="button"
                      class="dt-clear"
                      disabled={props.locked}
                      aria-label="Reset to current time"
                      title="Reset to current time"
                      onClick={() => setCustomDateTime("")}
                    >
                      <svg
                        width="12"
                        height="12"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        stroke-width="2.2"
                        stroke-linecap="round"
                        aria-hidden="true"
                      >
                        <path d="M6 6l12 12M18 6L6 18" />
                      </svg>
                    </button>
                  </div>
                ) : (
                  <div class="dt-trigger">
                    <button
                      type="button"
                      class="dt-btn"
                      disabled={props.locked}
                      aria-label="Pick past date and time (defaults to current time)"
                      title="Pick past date and time (defaults to current time)"
                      onClick={openPicker}
                    >
                      <svg
                        width="14"
                        height="14"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        stroke-width="1.9"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                        aria-hidden="true"
                      >
                        <rect x="3" y="4" width="18" height="18" />
                        <line x1="16" y1="2" x2="16" y2="6" />
                        <line x1="8" y1="2" x2="8" y2="6" />
                        <line x1="3" y1="10" x2="21" y2="10" />
                      </svg>
                      <span>Now</span>
                    </button>
                    {!props.locked && (
                      <input
                        ref={dtInputRef}
                        type="datetime-local"
                        class="dt-overlay"
                        value={customDateTime}
                        max={maxDateTime}
                        aria-label="Pick past date and time"
                        onFocus={refreshMax}
                        onPointerDown={refreshMax}
                        onClick={openPicker}
                        onInput={(e) =>
                          setCustomDateTime(
                            (e.target as HTMLInputElement).value,
                          )
                        }
                      />
                    )}
                  </div>
                )}
              </div>

              <button
                type="button"
                class={`lock-btn${props.locked ? " on" : ""}`}
                aria-pressed={props.locked}
                aria-label={props.locked ? "Unlock journal" : "Lock journal"}
                title={
                  props.locked ? "Unlock journal" : "Lock journal (read-only)"
                }
                onClick={props.onToggleLock}
              >
                {props.locked ? (
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    aria-hidden="true"
                  >
                    <rect x="3" y="11" width="18" height="11" />
                    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                  </svg>
                ) : (
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    aria-hidden="true"
                  >
                    <rect x="3" y="11" width="18" height="11" />
                    <path d="M7 11V7a5 5 0 0 1 9.9-1" />
                  </svg>
                )}
              </button>
            </div>

            <button
              type="button"
              class="send-btn"
              disabled={!canSend}
              aria-label="Add entry"
              title="Add entry"
              onClick={handleSubmit}
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2.2"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <polyline points="9 10 4 15 9 20" />
                <path d="M20 4v7a4 4 0 0 1-4 4H4" />
              </svg>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
