# Cross-posts new posts to Mastodon and Bluesky (POSSE: publish on bonney.cc
# first, then share copies elsewhere). The deploy workflow runs it once GitHub
# Pages is live; see the syndicate job in .github/workflows/jekyll.yml.
#
# A post is cross-posted once to each service when it is:
#   - published (Jekyll skips drafts and future-dated posts),
#   - dated on or after syndication.since in _config.yml,
#   - not marked `syndicate: false` in its front matter,
#   - not already listed in _data/syndication.yml, which this script keeps.
#
# The text is the title, the description when it fits, and the link. Set
# `syndicate_text:` in a post's front matter to use your own words instead;
# the link is still added after it.
#
# Secrets (repository Settings → Secrets and variables → Actions):
#   MASTODON_ACCESS_TOKEN  an access token with the write:statuses scope
#   BLUESKY_APP_PASSWORD   an app password for the Bluesky account
# A service whose secret is missing is skipped.
#
# To see what would be posted, without posting or saving anything:
#   DRY_RUN=1 bundle exec ruby .github/scripts/syndicate.rb

require "fileutils"
require "jekyll"
require "json"
require "net/http"
require "time"
require "yaml"

DATA_FILE = "_data/syndication.yml"
# The same image the site uses for og:image (_layouts/base.html).
CARD_IMAGE = "src/images/avatar-200x200.png"
LIMITS = { "mastodon" => 500, "bluesky" => 300 }.freeze
DRY_RUN = ENV["DRY_RUN"] == "1"

def request(method, url, headers: {}, body: nil)
  uri = URI(url)
  req = (method == :get ? Net::HTTP::Get : Net::HTTP::Post).new(uri, headers)
  req.body = body
  Net::HTTP.start(uri.host, uri.port, use_ssl: uri.scheme == "https", open_timeout: 15, read_timeout: 30) do |http|
    http.request(req)
  end
end

def post_json(url, payload, token: nil, headers: {})
  headers = headers.merge("Content-Type" => "application/json")
  headers["Authorization"] = "Bearer #{token}" if token
  response = request(:post, url, headers:, body: JSON.generate(payload))
  raise "#{url} answered #{response.code}: #{response.body}" unless response.is_a?(Net::HTTPSuccess)

  JSON.parse(response.body)
end

# Waits for GitHub Pages to serve the post, so link previews can read it.
def live?(url, attempts: 18)
  attempts.times do |i|
    sleep 10 if i.positive?
    return true if request(:get, url).is_a?(Net::HTTPSuccess)
  rescue StandardError
    next
  end
  false
end

def length(text) = text.grapheme_clusters.length

# The longest version of the text that fits the service's limit, ending in the link.
def compose(doc, url, limit)
  title = doc.data["title"].to_s.strip
  description = doc.data["description"].to_s.strip
  leads = if doc.data["syndicate_text"]
            [doc.data["syndicate_text"].to_s.strip]
          elsif description.empty?
            [title]
          else
            ["#{title}\n\n#{description}", title]
          end

  leads.each do |lead|
    text = "#{lead}\n\n#{url}"
    return text if length(text) <= limit
  end

  room = limit - length("…\n\n#{url}")
  "#{leads.last.grapheme_clusters.first(room).join.rstrip}…\n\n#{url}"
end

class Mastodon
  def initialize(instance, token)
    @instance = instance.chomp("/")
    @token = token
  end

  # Returns the URL of the new status.
  def post(text, key)
    status = post_json("#{@instance}/api/v1/statuses",
                       { status: text, visibility: "public", language: "en" },
                       token: @token, headers: { "Idempotency-Key" => key })
    status.fetch("url")
  end
end

class Bluesky
  XRPC = "https://bsky.social/xrpc"

  def initialize(handle, password)
    session = post_json("#{XRPC}/com.atproto.server.createSession", { identifier: handle, password: })
    @token, @did, @handle = session.values_at("accessJwt", "did", "handle")
  end

  # Returns the bsky.app URL of the new post. Bluesky doesn't build link cards
  # or links itself: the post has to carry the card and mark where the link is.
  def post(text, url:, title:, description:)
    start = text.byterindex(url)
    record = {
      "$type" => "app.bsky.feed.post",
      text:,
      createdAt: Time.now.utc.iso8601(3),
      langs: ["en"],
      facets: [{
        index: { byteStart: start, byteEnd: start + url.bytesize },
        features: [{ "$type" => "app.bsky.richtext.facet#link", uri: url }]
      }],
      embed: {
        "$type" => "app.bsky.embed.external",
        external: { uri: url, title:, description:, thumb: upload(CARD_IMAGE, "image/png") }
      }
    }
    created = post_json("#{XRPC}/com.atproto.repo.createRecord",
                        { repo: @did, collection: "app.bsky.feed.post", record: }, token: @token)
    "https://bsky.app/profile/#{@handle}/post/#{created.fetch('uri').split('/').last}"
  end

  private

  def upload(path, type)
    response = request(:post, "#{XRPC}/com.atproto.repo.uploadBlob",
                       headers: { "Content-Type" => type, "Authorization" => "Bearer #{@token}" },
                       body: File.binread(path))
    raise "Image upload answered #{response.code}: #{response.body}" unless response.is_a?(Net::HTTPSuccess)

    JSON.parse(response.body).fetch("blob")
  end
end

def save(done)
  FileUtils.mkdir_p(File.dirname(DATA_FILE))
  File.write(DATA_FILE, "# Where each post was cross-posted. Kept by .github/scripts/syndicate.rb.\n" +
                        YAML.dump(done).delete_prefix("---\n"))
end

site = Jekyll::Site.new(Jekyll.configuration("quiet" => true))
site.read
config = site.config.fetch("syndication")
since = Time.parse(config.fetch("since").to_s)
done = File.exist?(DATA_FILE) ? YAML.safe_load_file(DATA_FILE) || {} : {}

secrets = { "mastodon" => ENV["MASTODON_ACCESS_TOKEN"].to_s, "bluesky" => ENV["BLUESKY_APP_PASSWORD"].to_s }
services = LIMITS.keys.select do |name|
  next true if DRY_RUN || !secrets[name].empty?

  puts "::notice::No secret for #{name}, so it is skipped."
  false
end

clients = Hash.new do |hash, name|
  hash[name] = name == "mastodon" ? Mastodon.new(config.fetch("mastodon"), secrets[name]) : Bluesky.new(config.fetch("bluesky"), secrets[name])
end
failures = 0

site.posts.docs.each do |doc|
  next if doc.date < since || doc.data["syndicate"] == false

  pending = services.reject { |name| done.dig(doc.url, name) }
  next if pending.empty?

  url = site.config.fetch("url") + doc.url
  unless DRY_RUN || live?(url)
    puts "::warning::#{url} isn't live yet. The next deploy will cross-post it."
    next
  end

  pending.each do |name|
    text = compose(doc, url, LIMITS[name])
    if DRY_RUN
      puts "Would post to #{name} (#{length(text)}/#{LIMITS[name]}):", text.gsub(/^/, "    "), ""
      next
    end

    copy = if name == "mastodon"
             clients[name].post(text, doc.url)
           else
             clients[name].post(text, url:, title: doc.data["title"].to_s, description: doc.data["description"].to_s)
           end
    (done[doc.url] ||= {})[name] = copy
    save(done)
    puts "Posted #{doc.url} to #{name}: #{copy}"
  rescue StandardError => e
    failures += 1
    puts "::error::Couldn't post #{doc.url} to #{name}: #{e.message}"
  end
end

exit 1 if failures.positive?
