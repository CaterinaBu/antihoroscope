import { Panel, Group, Div, Button, Title, Text } from "@vkontakte/vkui";

export default function ShopPanel({ id, onBuy }) {
  return (
    <Panel id={id}>
      <Group>
        <Div>
          <Title level="1" weight="2" style={{ marginBottom: 24 }}>
            Магазин
          </Title>

          {/* 5 за 1 голос */}
          <PackageRow
            amount={5}
            price={1}
            onBuy={onBuy}
          />

          {/* 20 за 3 голоса */}
          <PackageRow
            amount={20}
            price={3}
            onBuy={onBuy}
          />

          {/* 50 за 5 голосов */}
          <PackageRow
            amount={50}
            price={5}
            onBuy={onBuy}
          />
        </Div>
      </Group>
    </Panel>
  );
}

function PackageRow({ amount, price, onBuy }) {
  return (
    <Div style={rowStyle}>
      <div style={leftBlock}>
        <Title level="2" weight="2">
          {amount}
        </Title>
        <Text style={{ opacity: 0.7 }}>
          предсказаний
        </Text>
      </div>

      <div style={priceBlock}>
        <Text weight="2">
          {price} голос{price > 1 ? "а" : ""}
        </Text>
      </div>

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

const leftBlock = {
  display: "flex",
  flexDirection: "column"
};

const priceBlock = {
  flex: 1,
  textAlign: "center"
};
