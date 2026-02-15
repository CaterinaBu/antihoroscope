import { Panel, Div, Button } from "@vkontakte/vkui";
import Header from "../layout/Header";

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

      <Header
  title="Антигороскоп"
  contextOpened={contextOpened}
  setContextOpened={setContextOpened}
  switchPanel={switchPanel}
  available={available}

        timeLeft={timeLeft}
  handleFree={() => handleFree(addGeneration)}
  formatTime={formatTime}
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
