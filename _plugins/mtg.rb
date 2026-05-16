require 'cgi'
require 'uri'

module Jekyll
  module MTG
    SPECIAL = { 'T' => 'tap', 'Q' => 'untap' }

    def self.mana(content)
      content.gsub(/\{([WUBRGTQXYZCSE]|\d+|[WUBRG2C]\/[WUBRGP])\}/i) do
        sym = $1.upcase
        css = SPECIAL[sym] || sym.downcase.tr('/', '')
        "<i class=\"ms ms-cost ms-#{css}\" title=\"{#{sym}}\"></i>"
      end
    end

    def self.card(content)
      content.gsub(/(!)?\[\[([^\]]+)\]\]/) do
        is_image = !$1.nil?
        name, print_info = $2.split('|', 2).map(&:strip)
        set_code, number = nil, nil
        if print_info && print_info =~ /\A(\S+)\s+(\S+)\z/
          set_code = $1.downcase
          number = $2
        elsif print_info && print_info =~ /\A(\S+)\z/
          set_code = $1.downcase
        end
        safe = CGI.escapeHTML(name)
        attrs = "data-card=\"#{safe}\""
        attrs += " data-card-image" if is_image
        if set_code && number
          attrs += " data-set=\"#{CGI.escapeHTML(set_code)}\" data-number=\"#{CGI.escapeHTML(number)}\""
          href = "https://scryfall.com/card/#{URI.encode_www_form_component(set_code)}/#{URI.encode_www_form_component(number)}"
        elsif set_code
          attrs += " data-set=\"#{CGI.escapeHTML(set_code)}\""
          href = "https://scryfall.com/search?q=#{URI.encode_www_form_component("!\"#{name}\" set:#{set_code}")}"
        else
          href = "https://scryfall.com/search?q=#{URI.encode_www_form_component("!\"#{name}\"")}"
        end
        "<a href=\"#{href}\" #{attrs} target=\"_blank\" rel=\"noopener noreferrer\">#{safe}</a>"
      end
    end
  end

  module MTGFilters
    def mtg_mana(content); MTG.mana(content); end
    def mtg_card(content); MTG.card(content); end
  end
end

Liquid::Template.register_filter(Jekyll::MTGFilters)

# Run card substitution before kramdown so pipe characters inside
# [[Card | SET NUM]] don't get parsed as markdown table syntax.
Jekyll::Hooks.register [:documents, :pages], :pre_render do |doc|
  ext = doc.respond_to?(:extname) ? doc.extname : File.extname(doc.path)
  next unless ext =~ /\.(md|markdown)\z/i
  doc.content = Jekyll::MTG.card(doc.content)
end
