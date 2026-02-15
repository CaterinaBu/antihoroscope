import { Panel, Div, Button } from "@vkontakte/vkui";
import Header from "../layout/Header";

export default function AdultPanel({
  id,
  contextOpened,
  setContextOpened,
  switchPanel,
  adultConfirmed,
  setAdultConfirmed,
  generateAdult,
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


      {!adultConfirmed ? (
        <Div style={{ textAlign: "center", marginTop: 80 }}>
          <h3>Контент 18+</h3>
          <p>Подтвердите, что вам исполнилось 18 лет.</p>

          <Button
            size="l"
            mode="primary"
            onClick={() => setAdultConfirmed(true)}
          >
            Мне есть 18 лет
          </Button>
        </Div>
      ) : (
        <Div style={{ textAlign: "center", marginTop: 80 }}>
          <h3>18+ Предсказание</h3>

          <Button
            size="l"
            mode="primary"
            onClick={generateAdult}
          >
            Получить предсказание
          </Button>

          <Div style={{ marginTop: 15 }}>
            Доступно: {available}
          </Div>
        </Div>
      )}
    </Panel>
  );
}
