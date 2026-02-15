import { Div, Button } from "@vkontakte/vkui";
import { useFreeGeneration } from "../hooks/useFreeGeneration";

export default function AppHeader({
  activePanel,
  switchPanel,
  available,
  addGeneration
}) {
  const { timeLeft, handleFree, formatTime } = useFreeGeneration();

  return (
    <Div
      style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        padding: "12px 16px",
        borderBottom: "1px solid var(--vkui--color_separator_primary)"
      }}
    >
      {/* Левая часть — заголовок */}
      <Button
  size="s"
  mode="tertiary"
  onClick={() => switchPanel("home")}
>
  Меню
</Button>

      <div
        style={{
          fontWeight: 600,
          fontSize: 18,
          cursor: "pointer"
        }}
        onClick={() => switchPanel("home")}
      >
        Антигороскоп
      </div>

      {/* Правая часть — генерации */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 12
        }}
      >
        <span style={{ fontSize: 14 }}>
          Доступно: {available}
        </span>

        {timeLeft === 0 ? (
          <Button
  size="s"
  mode="primary"
  disabled={timeLeft > 0}
  onClick={onFreeClick}
>
  {timeLeft > 0 ? formatTime(timeLeft) : "Бесплатно"}
</Button>

        ) : (
          <span style={{ fontSize: 12 }}>
            {formatTime(timeLeft)}
          </span>
        )}
      </div>
    </Div>
  );
}
