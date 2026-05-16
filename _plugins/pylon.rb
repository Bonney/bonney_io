require 'kramdown'

module Jekyll
  module PylonFilters
    PYLON_CONTAINERS = %w[list vstack hstack row view].freeze

    def pylon_wrap(content)
      tags = PYLON_CONTAINERS.join('|')
      pattern = /(<(#{tags})\b[^>]*>)((?:(?!<\/?(?:#{tags})\b).)*?)(<\/\2>)/m
      loop do
        matched = false
        content = content.gsub(pattern) do
          matched = true
          open_tag, inner, close_tag = $1, $3, $4
          wrapped = inner.each_line.map do |line|
            stripped = line.strip
            if stripped.empty? || stripped.start_with?('<') || stripped.start_with?("\x01")
              line
            else
              line.sub(stripped, "<text>#{render_inline_markdown(stripped)}</text>")
            end
          end.join
          "\x01#{open_tag[1..]}#{wrapped}\x01#{close_tag[1..]}"
        end
        break unless matched
      end
      content.gsub("\x01", '<')
    end

    private

    def render_inline_markdown(text)
      protected_text = text.gsub('|', "\x02")
      html = Kramdown::Document.new(protected_text).to_html.strip
      html = html.sub(/\A<p>/, '').sub(/<\/p>\z/, '')
      html.gsub("\x02", '|')
    end
  end
end

Liquid::Template.register_filter(Jekyll::PylonFilters)
