/**
 * 生成指定长度的十六进制随机字符串。
 * 新浏览器使用 randomUUID，旧浏览器使用 getRandomValues；普通业务编号才允许非安全兜底。
 */
export const makeRandomHex = (byteLength = 16, secureOnly = false) => {
  const requiredLength = Math.max(1, byteLength) * 2;
  const cryptoApi = typeof window !== "undefined" ? window.crypto : undefined;

  if (typeof cryptoApi?.randomUUID === "function") {
    let value = "";
    while (value.length < requiredLength) {
      value += cryptoApi.randomUUID().replace(/-/g, "");
    }
    return value.slice(0, requiredLength);
  }

  if (typeof cryptoApi?.getRandomValues === "function") {
    const bytes = new Uint8Array(Math.max(1, byteLength));
    cryptoApi.getRandomValues(bytes);
    return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  }

  if (secureOnly) throw new Error("secure_random_unavailable");

  // 防重复提交编号不是登录凭证，极旧浏览器可用时间和随机数组合作为最后兜底。
  let fallback = Date.now().toString(16);
  while (fallback.length < requiredLength) {
    fallback += Math.random().toString(16).slice(2);
  }
  return fallback.slice(0, requiredLength);
};
