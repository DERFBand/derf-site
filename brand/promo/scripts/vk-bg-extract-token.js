(function () {
  var html = document.documentElement.innerHTML;
  var m = html.match(/access_token["']?\s*[:=]\s*["'](vk1\.a\.[^"']+)/);
  return m ? m[1] : "";
})()