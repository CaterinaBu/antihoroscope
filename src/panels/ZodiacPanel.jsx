import { Panel, Div, Button } from "@vkontakte/vkui";
import { useState } from "react";

const signs = [
  "Овен","Телец","Близнецы","Рак",
  "Лев","Дева","Весы","Скорпион",
  "Стрелец","Козерог","Водолей","Рыбы"
];

export default function ZodiacPanel({
  id,
  generate,
  available
}) {
  const [selected, setSelected] = useState(null);

  return (
    <Panel id={id}>
      <Div>
        <h2>Предсказание по знаку</h2>

        <div className="zodiac-grid">
          {signs.map(sign => (
            <div
              key={sign}
              className={`zodiac-card ${selected === sign ? "active" : ""}`}
              onClick={() => setSelected(sign)}
            >
              {sign}
            </div>
          ))}
        </div>

        <Button
          style={{ marginTop: 20 }}
          stretched
          mode="primary"
          onClick={() => selected && generate(selected)}
        >
          Получить предсказание
        </Button>

        <Div style={{ marginTop: 20 }}>
          Доступно: {available}
        </Div>
      </Div>
    </Panel>
  );
}
