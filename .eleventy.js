module.exports = function(eleventyConfig) {
  eleventyConfig.setUseGitIgnore(false);
  eleventyConfig.addPassthroughCopy("src");
  eleventyConfig.addPassthroughCopy("CNAME");

  // [[Card Name]] → Scryfall exact-name search link
  eleventyConfig.amendLibrary("md", mdLib => {
    // {W}, {2/R}, {T}, etc. → mana symbols via mana-font
    mdLib.inline.ruler.push("mtg_mana", (state, silent) => {
      const src = state.src;
      const pos = state.pos;
      if (src.charCodeAt(pos) !== 123) return false; // '{'
      const match = src.slice(pos).match(/^\{([WUBRGTQXYZCSE]|\d+|[WUBRG2C]\/[WUBRGP])\}/i);
      if (!match) return false;
      if (!silent) {
        const code = match[1].toUpperCase();
        let cssClass = code.toLowerCase().replace("/", "");
        if (cssClass === "t") cssClass = "tap";
        if (cssClass === "q") cssClass = "untap";
        const token = state.push("html_inline", "", 0);
        token.content = `<i class="ms ms-cost ms-${cssClass}" title="{${code}}"></i>`;
      }
      state.pos = pos + match[0].length;
      return true;
    });

    mdLib.inline.ruler.push("mtg_card", (state, silent) => {
      const src = state.src;
      const pos = state.pos;
      if (src.charCodeAt(pos) !== 91 || src.charCodeAt(pos + 1) !== 91) return false;
      const close = src.indexOf("]]", pos + 2);
      if (close === -1) return false;
      const cardName = src.slice(pos + 2, close).trim();
      if (!cardName) return false;
      if (!silent) {
        const href = `https://scryfall.com/search?q=${encodeURIComponent(`!"${cardName}"`)}`;
        const token = state.push("html_inline", "", 0);
        token.content = `<a href="${href}" data-card="${cardName}" target="_blank" rel="noopener noreferrer">${cardName}</a>`;
      }
      state.pos = close + 2;
      return true;
    });
  });

  eleventyConfig.addFilter("excerpt", function(content) {
    const match = content.match(/<p>([\s\S]*?)<\/p>/);
    return match ? match[1] : "";
  });

  eleventyConfig.addCollection("posts", function(collectionApi) {
    return collectionApi.getFilteredByGlob("posts/**/*.md")
      .sort((a, b) => b.date - a.date);
  });

  return {
    dir: {
      input: ".",
      output: "_site",
      includes: "_includes",
      layouts: "_includes/layouts",
      data: "_data",
    },
    templateFormats: ["liquid", "html", "md"],
    htmlTemplateEngine: "liquid",
    markdownTemplateEngine: "liquid",
  };
};
