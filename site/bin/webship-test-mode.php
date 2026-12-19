<?php

// Puts the app in production mode (no debug information, no debug toolbar, no
// code generator) or in development mode, the way the application template
// sets them: the YII_DEBUG and YII_ENV constants of web/index.php.
//
// Usage: php bin/webship-test-mode.php production|development

$mode = $argv[1] ?? '';
$values = ['production' => ['false', 'prod'], 'development' => ['true', 'dev']];
if (!isset($values[$mode])) {
    fwrite(STDERR, "Usage: php bin/webship-test-mode.php production|development\n");
    exit(1);
}
[$debug, $env] = $values[$mode];
$file = dirname(__DIR__) . '/web/index.php';
$text = file_get_contents($file);
$text = preg_replace("/(?:\\/\\/\\s*)?defined\\('YII_DEBUG'\\) or define\\('YII_DEBUG', \\w+\\);/", "defined('YII_DEBUG') or define('YII_DEBUG', $debug);", $text, 1, $a);
$text = preg_replace("/(?:\\/\\/\\s*)?defined\\('YII_ENV'\\) or define\\('YII_ENV', '\\w+'\\);/", "defined('YII_ENV') or define('YII_ENV', '$env');", $text, 1, $b);
if (!$a || !$b) {
    fwrite(STDERR, "web/index.php: the YII_DEBUG and YII_ENV lines were not found.\n");
    exit(1);
}
file_put_contents($file, $text);
echo "The app is in $mode mode.\n";
