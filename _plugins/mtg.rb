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
        name, print_info = $1.split('|', 2).map(&:strip)
        set_code, number = nil, nil
        if print_info && print_info =~ /\A(\S+)\s+(\S+)\z/
          set_code = $1.downcase
          number = $2
        end
        safe = CGI.escapeHTML(name)
        attrs = "data-card=\"#{safe}\""
        if set_code && number
          attrs += " data-set=\"#{CGI.escapeHTML(set_code)}\" data-number=\"#{CGI.escapeHTML(number)}\""
          href = "https://scryfall.com/card/#{URI.encode_www_form_component(set_code)}/#{URI.encode_www_form_component(number)}"
        else
          href = "https://scryfall.com/search?q=#{URI.encode_www_form_component("!\"#{name}\"")}"
        end
        "<a href=\"#{href}\" #{attrs} target=\"_blank\" rel=\"noopener noreferrer\">#{safe}</a>"
      end
    end
  end
end

Liquid::Template.register_filter(Jekyll::MTGFilters)
