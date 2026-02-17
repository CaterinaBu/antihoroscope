import { Panel, Group, Div, Button, Title, Text } from "@vkontakte/vkui";

export default function ShopPanel({ id, onBuy }) {
  return (
    <Panel id={id}>
      <Group>
        <Div>
          <Title level="1" weight="2" style={{ marginBottom: 24 }}>
            Магазин
          </Title>

          <PackageRow amount={5} price={1} onBuy={onBuy} />
          <PackageRow amount={20} price={3} onBuy={onBuy} />
          <PackageRow amount={50} price={5} onBuy={onBuy} />
        </Div>
      </Group>
    </Panel>
  );
}

function PackageRow({ amount, price, onBuy }) {
  return (
    <Div style={rowStyle}>
      
      {/* Голоса слева */}
      <div style={voiceBlock}>
        <Text weight="2" style={{ opacity: 0.8 }}>
          {price} голос{price > 1 ? "а" : ""}
        </Text>
      </div>

      {/* Количество — крупно */}
      <div style={amountBlock}>
        <div style={amountNumber}>
          {amount}
        </div>
        <Text style={{ opacity: 0.7 }}>
          предсказаний
        </Text>
      </div>

      {/* Кнопка */}
      <Button
        size="m"
        mode="primary"
        onClick={() => onBuy(amount, price)}
      >
        Купить
      </Button>
    </Div>
  );
}

const rowStyle = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  padding: 18,
  borderRadius: 16,
  background: "var(--vkui--color_background_secondary)",
  marginBottom: 16,
  gap: 16
};

const voiceBlock = {
  minWidth: 90
};

const amountBlock = {
  flex: 1,
  textAlign: "center"
};

const amountNumber = {
  fontSize: 28,
  fontWeight: 700,
  lineHeight: 1
};
