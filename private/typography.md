---
const { bkg, color, btnText, link } = Astro.props;
---

<a href={link} class={` bg-${bkg} text-${color} py-2 px-8 focus-visible:ring-4 focus-visible:ring-offset-4 focus-visible:ring-${bkg}`}>{btnText}</a>

// usage:

---
import Button from "../components/Button.astro"
---

<Button bkg="neutral-900" color="neutral-200" btnText="Read more" link="/blog/post-1/"/>


# VStack.astro
---
interface Props {
    alignment: string;
    spacing: string;
  }
  
const {
    alignment = "center",
    spacing = "4"
} = Astro.props;
---

<div class="flex flex-col items-${alignment} gap-${spacing}">
    <slot />
</div>

<VStack alignment="start" spacing="12">

</VStack>