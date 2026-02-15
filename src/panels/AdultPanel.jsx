import { Panel, Div, Button } from "@vkontakte/vkui";
import { useState } from "react";

export default function AdultPanel({
  id,
  generate,
  available
}) {
  const [confirmed, setConfirmed] = useState(false);

  return (
    <Panel id={id}>
      <Div>
        {!confirmed ? (
          <>
            <h2>18+</h2>
            <Button
              stretched
              mode="primary"
              onClick={() => setConfirmed(true)}
            >
              Мне есть 18 лет
            </Button>
          </>
        ) : (
          <>
            <Button
              stretched
              mode="primary"
              onClick={generate}
            >
              Получить предсказание 18+
            </Button>
          </>
        )}

        <Div style={{ marginTop: 20 }}>
          Доступно: {available}
        </Div>
      </Div>
    </Panel>
  );
}
