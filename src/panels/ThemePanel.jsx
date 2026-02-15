import { Panel, Group, Div, Radio } from "@vkontakte/vkui";
import Header from "../layout/Header";
import { useTheme } from "../context/ThemeContext";

export default function ThemePanel({
  id,
  contextOpened,
  setContextOpened,
  switchPanel
}) {
  const { theme, setTheme, accent, setAccent } = useTheme();

  return (
    <Panel nav={nav}>

      <Header
        title="Тема"
        contextOpened={contextOpened}
        setContextOpened={setContextOpened}
        switchPanel={switchPanel}
      />

      <Group>
        <Div><b>Основная тема</b></Div>

        <Radio
          name="theme"
          value="light"
          checked={theme === "light"}
          onChange={() => setTheme("light")}
        >
          Светлая
        </Radio>

        <Radio
          name="theme"
          value="dark"
          checked={theme === "dark"}
          onChange={() => setTheme("dark")}
        >
          Тёмная
        </Radio>
      </Group>

      <Group>
        <Div><b>Акцентный цвет</b></Div>

        <Radio
          name="accent"
          value="blue"
          checked={accent === "blue"}
          onChange={() => setAccent("blue")}
        >
          Синий (по умолчанию)
        </Radio>

        <Radio
          name="accent"
          value="orange"
          checked={accent === "orange"}
          onChange={() => setAccent("orange")}
        >
          Оранжевый
        </Radio>

        <Radio
          name="accent"
          value="purple"
          checked={accent === "purple"}
          onChange={() => setAccent("purple")}
        >
          Фиолетовый
        </Radio>
      </Group>
    </Panel>
  );
}
