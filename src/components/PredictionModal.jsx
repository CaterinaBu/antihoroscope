import { ModalRoot, ModalPage, Button, Div } from "@vkontakte/vkui";
import { useEffect, useState } from "react";

export default function PredictionModal({ active, text, onClose, onNew }) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (active) {
      setTimeout(() => setVisible(true), 50);
    } else {
      setVisible(false);
    }
  }, [active]);

  return (
    <ModalRoot activeModal={active ? "prediction" : null}>
      <ModalPage id="prediction" onClose={onClose}>
        <Div
          style={{
            opacity: visible ? 1 : 0,
            transform: visible ? "scale(1)" : "scale(0.9)",
            transition: "all 0.3s ease",
            textAlign: "center",
            fontSize: 18,
            padding: 40
          }}
        >
          {text}
        </Div>

        <Div style={{ display: "flex", gap: 10 }}>
          <Button stretched mode="secondary" onClick={onClose}>
            Закрыть
          </Button>
          <Button stretched onClick={onNew}>
            Новое предсказание
          </Button>
        </Div>
      </ModalPage>
    </ModalRoot>
  );
}
