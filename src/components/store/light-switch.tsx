import { useRef } from "react";
import * as Menu from "@radix-ui/react-dropdown-menu";
import { lightNames, setLight, useLightChoice, type LightChoice } from "@/lib/light";

const choices: LightChoice[] = ["day", "dusk", "night", "clock"];

/** A disc split by the line: mostly lit by day, half at dusk, mostly dark at night. */
export function LightMark() {
  return (
    <span className="light-mark" aria-hidden="true">
      <span />
    </span>
  );
}

/** Header control: opens the light presets. */
export function LightSwitch() {
  const choice = useLightChoice();
  const byPointer = useRef(false);
  return (
    <Menu.Root modal={false}>
      <Menu.Trigger asChild>
        <button type="button" className="light-toggle" aria-label="Change the light of the shop">
          <LightMark />
        </button>
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content
          className="light-menu"
          align="end"
          sideOffset={10}
          collisionPadding={12}
          onPointerUpCapture={() => (byPointer.current = true)}
          onKeyDownCapture={() => (byPointer.current = false)}
          onCloseAutoFocus={(e) => {
            // Focus goes back to the button for the keyboard; after a mouse it would only draw a box.
            if (byPointer.current) e.preventDefault();
          }}
        >
          <Menu.RadioGroup value={choice} onValueChange={(v) => setLight(v as LightChoice)}>
            {choices.map((id) => (
              <Menu.RadioItem key={id} value={id} className="light-item">
                <LightSwatch id={id} />
                {lightNames[id]}
                <Menu.ItemIndicator className="light-on" />
              </Menu.RadioItem>
            ))}
          </Menu.RadioGroup>
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}

function LightSwatch({ id }: { id: LightChoice }) {
  if (id === "clock")
    return (
      <span className="light-swatch light-swatch-clock" aria-hidden="true">
        <i data-light="day" />
        <i data-light="dusk" />
        <i data-light="night" />
      </span>
    );
  return (
    <span className="light-swatch" data-light={id} aria-hidden="true">
      <i />
    </span>
  );
}

/** The same presets laid out in a row, for the menu and the footer. */
export function LightRow() {
  const choice = useLightChoice();
  return (
    <div className="light-row" role="group" aria-label="Light of the shop">
      {choices.map((id) => (
        <button key={id} type="button" aria-pressed={choice === id} onClick={() => setLight(id)}>
          <LightSwatch id={id} />
          {id === "clock" ? "My clock" : lightNames[id]}
        </button>
      ))}
    </div>
  );
}
