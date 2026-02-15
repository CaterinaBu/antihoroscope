import { Panel, Div, Button } from "@vkontakte/vkui";
import Header from "../layout/Header";

export default function ZodiacPanel({
  id,
  contextOpened,
  setContextOpened,
  switchPanel,
  selectedSign,
  setSelectedSign,
  generateZodiac,
  available
}) {
  const signs = [
    { id: "aries", name: "Овен", icon: "♈" },
    { id: "taurus", name: "Телец", icon: "♉" },
    { id: "gemini", name: "Близнецы", icon: "♊" },
    { id: "cancer", name: "Рак", icon: "♋" },
    { id: "leo", name: "Лев", icon: "♌" },
    { id: "virgo", name: "Дева", icon: "♍" },
    { id: "libra", name: "Весы", icon: "♎" },
    { id: "scorpio", name: "Скорпион", icon: "♏" },
    { id: "sagittarius", name: "Стрелец", icon: "♐" },
    { id: "capricorn", name: "Козерог", icon: "♑" },
    { id: "aquarius", name: "Водолей", icon: "♒" },
    { id: "pisces", name: "Рыбы", icon: "♓" }
  ];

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


      <Div>
        <h3 style={{ textAlign: "center" }}>
          Выберите знак зодиака
        </h3>

        <div className="zodiac-grid">
          {signs.map(sign => (
            <div
              key={sign.id}
              className={`zodiac-card ${
                selectedSign === sign.id ? "active" : ""
              }`}
              onClick={() => setSelectedSign(sign.id)}
            >
              <div className="zodiac-icon">{sign.icon}</div>
              <div className="zodiac-name">{sign.name}</div>
            </div>
          ))}
        </div>

        <Div style={{ textAlign: "center", marginTop: 30 }}>
          <Button
            size="l"
            mode="primary"
            disabled={!selectedSign}
            onClick={() => generateZodiac(selectedSign)}
          >
            Получить предсказание
          </Button>

          <Div style={{ marginTop: 15 }}>
            Доступно: {available}
          </Div>
        </Div>
      </Div>
    </Panel>
  );
}
