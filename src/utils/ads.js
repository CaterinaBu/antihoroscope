import bridge from "@vkontakte/vk-bridge";

export async function showRewardedAd(onSuccess) {
  try {
    const result = await bridge.send("VKWebAppShowNativeAds", {
      ad_format: "reward"
    });

    if (result.result) {
      onSuccess();
    }
  } catch (error) {
    console.log("Ошибка рекламы:", error);
  }
}
