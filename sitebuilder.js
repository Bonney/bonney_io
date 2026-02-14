// Post Markdown Template:

// # {Post Title}
// {YYYY-MM-DD}

// {Post Content}

// Desired output:

// <article id="{post_title}">
//     <h1>{Post Title}</h1>
//     <time>{YYYY-MM-DD}</time>
//     <p>{Post Content}</p>
// </article>


const fs = require('fs');
const path = require('path');
const marked = require('marked');

// Posts are located in ./posts
const postsDir = path.join(__dirname, 'posts');

// Fetch each .md file in the postsDirectory
fetch(postsDir)
  .then((posts) => {
    console.log(posts);
    console.log("fetched");
    // get the container DIV with id "posts"
    const postsContainer = document.getElementById('posts');
    postsContainer.innerHTML = '<h1>Hello?</h1>';

    // For each post, create an HTML file
    posts.forEach((post) => {
        console.log(post);
      // Create the HTML file
      createHTML(post);
      // Append post to container div
        const article = document.createElement('article');
        article.id = post;
        postsContainer.appendChild(article);
    });
  })
  .catch((err) => {
    console.error(err);
  });

  function createHTML(post) {
    // Read the contents of the post
    fs.readFile(post, 'utf8', (err, data) => {
      if (err) {
        console.error(err);
        return;
      }
      // Convert the markdown to HTML
      const html = marked(data);
      // Create the HTML file
      fs.writeFile(`${post}.html`, html, (err) => {
        if (err) {
          console.error(err);
          return;
        }
        console.log(`Created ${post}.html`);
      });
    });
  }