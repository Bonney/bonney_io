require 'cgi'
require 'uri'

module Jekyll
  module MTGFilters
    SPECIAL = { 'T' => 'tap', 'Q' => 'untap' }

    def mtg_mana(content)
      content.gsub(/\{([WUBRGTQXYZCSE]|\d+|[WUBRG2C]\/[WUBRGP])\}/i) do
        sym = $1.upcase
        css = SPECIAL[sym] || sym.downcase.tr('/', '')
        "<i class=\"ms ms-cost ms-#{css}\" title=\"{#{sym}}\"></i>"
      end
    end

    def mtg_card(content)
      content.gsub(/\[\[([^\]]+)\]\]/) do
        name = $1.strip
        href = "https://scryfall.com/search?q=#{URI.encode_www_form_component("!\"#{name}\"")}"
        safe = CGI.escapeHTML(name)
        "<a href=\"#{href}\" data-card=\"#{safe}\" target=\"_blank\" rel=\"noopener noreferrer\">#{safe}</a>"
      end
    end
  end
end

Liquid::Template.register_filter(Jekyll::MTGFilters)
