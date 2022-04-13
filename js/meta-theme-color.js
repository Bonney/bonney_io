// https://codepen.io/romainblatrix/pen/YXgBoO
const hexToRGB = (hex) => {
    var result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    return result
      ? {
          r: parseInt(result[1], 16),
          g: parseInt(result[2], 16),
          b: parseInt(result[3], 16),
        }
      : null;
  };
  // https://codepen.io/romainblatrix/pen/YXgBoO
  const getColorDiff = (cola, colb) => {
    a = hexToRGB(cola);
    b = hexToRGB(colb);
    return Math.sqrt(
      Math.pow(a.r - b.r, 2) + Math.pow(a.g - b.g, 2) + Math.pow(a.b - b.b, 2)
    );
  };
  // https://css-tricks.com/converting-color-spaces-in-javascript/#hex-from-rgb-in-string
  const RGBToHex = (rgb) => {
    // Choose correct separator
    let sep = rgb.indexOf(",") > -1 ? "," : " ";
    // Turn "rgb(r,g,b)" into [r,g,b]
    rgb = rgb.substr(4).split(")")[0].split(sep);
  
    let r = (+rgb[0]).toString(16),
      g = (+rgb[1]).toString(16),
      b = (+rgb[2]).toString(16);
  
    if (r.length == 1) r = "0" + r;
    if (g.length == 1) g = "0" + g;
    if (b.length == 1) b = "0" + b;
  
    return "#" + r + g + b;
  };
  
  const colors = ["#58A941", "#CA8B02", "#EC7608", "#E65453", "#A759A8", "#1FA4DB"];
  const isMac = navigator.userAgent.toLowerCase().indexOf("macintosh") > -1;
  const initColorThemeCycle = () => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }
    const navbar = document.querySelector("#navbar");
    const mobileNav = document.querySelector(".mobile-nav");
    const themeColorMeta = document.querySelector('meta[name="theme-color"]');
    const darkModeQuery = window.matchMedia("(prefers-color-scheme: dark)");
    let navIsVisible = false;
    const updateThemeColor = () => {
      if (!navIsVisible) {
        return;
      }
      requestAnimationFrame(() => {
        let themeColor = themeColorMeta.content;
        if (mobileNav.offsetParent !== null) {
          themeColor = window.getComputedStyle(mobileNav).backgroundColor;
        } else if (navbar.offsetParent !== null) {
          themeColor = window.getComputedStyle(navbar).backgroundColor;
        }
        if (isMac && darkModeQuery.matches) {
          // on the mac we need to stick to colors that Safari will actually use
          const colorDifferences = colors.map((color, index) =>
            getColorDiff(color, RGBToHex(themeColor))
          );
          themeColor =
            colors[colorDifferences.indexOf(Math.min.apply(null, colorDifferences))];
        }
        themeColorMeta.content = themeColor;
      });
      setTimeout(updateThemeColor, 100);
    };
    updateThemeColor();
    const observer = new IntersectionObserver(
      (entries) => {
        navIsVisible = entries.filter((entry) => entry.isIntersecting).length > 0;
        if (navIsVisible) {
          updateThemeColor();
        }
      },
      { threshold: [0, 1] }
    );
    // observer.observe(navbar);
    // observer.observe(mobileNav);
  };
  if (document.readyState === "complete" || document.readyState === "interactive") {
    initColorThemeCycle();
  } else {
    document.addEventListener("DOMContentLoaded", initColorThemeCycle);
  }
  
  