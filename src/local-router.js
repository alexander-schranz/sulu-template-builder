import { media } from "./media";
// Sulu's frontend expects the FOS routing API. No Symfony routes are installed.
export default {
  generate(name, parameters = {}) {
    if (name === "sulu_media.redirect")
      return (media.find((m) => m.id === Number(parameters.id)) || media[0])
        .url;
    const query = new URLSearchParams(parameters).toString();
    return "/__studio/" + encodeURIComponent(name) + (query ? "?" + query : "");
  },
  setRoutingData() {},
};
