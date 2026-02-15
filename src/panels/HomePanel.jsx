import { Panel, Div, Button } from "@vkontakte/vkui";
import AppHeader from "../components/AppHeader";

export default function HomePanel({
  id,
  contextOpened,
  setContextOpened,
  switchPanel,
  generateHome,
  available
}) {
  return (
    <Panel id={id}>

      <AppHeader
        title="Антигороскоп"
        available={available}
        onFreeClick={onFreeClick}
        timeLeft={timeLeft}
      />

      <Div style={{ textAlign: "center", marginTop: 80 }}>
        <h2>Антигороскоп</h2>
        <p>Никакой астрологии — только случайность и немного иронии.</p>

        <Button size="l" mode="primary" onClick={generateHome}>
          Получить предсказание
        </Button>

        <Div style={{ marginTop: 20 }}>
          Доступно: {available}
        </Div>
      </Div>
    </Panel>
  );
}
