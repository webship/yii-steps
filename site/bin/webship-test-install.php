<?php

// Wires the pack's test app (site/ of the pack, copied over a new app of the
// official basic application template) into the template's own files:
//
// - config/db.php: the database of the container (DDEV's MariaDB: host db,
//   database, user and password "db"), unless WEBSHIP_TEST_DSN names another;
// - config/web.php and config/console.php: the template's configuration,
//   merged with config/webship-test.php and config/webship-test-console.php;
// - controllers/SiteController.php: the contact form's verification code is
//   "testme" in every mode (the template sets it so for its own tests only).
//
// Run it again and it changes nothing more. Usage: php bin/webship-test-install.php

$root = dirname(__DIR__);

function webship_test_edit($file, callable $change)
{
    $before = file_get_contents($file);
    $after = $change($before);
    if ($after !== $before) {
        file_put_contents($file, $after);
        echo "Changed $file\n";
    }
}

$dsn = getenv('WEBSHIP_TEST_DSN') ?: 'mysql:host=db;dbname=db';
$dbUser = getenv('WEBSHIP_TEST_DB_USER') ?: 'db';
$dbPassword = getenv('WEBSHIP_TEST_DB_PASSWORD') ?: 'db';
file_put_contents("$root/config/db.php", "<?php\n\n// The database of the container (the pack's test app).\nreturn [\n    'class' => 'yii\\\\db\\\\Connection',\n    'dsn' => " . var_export($dsn, true) . ",\n    'username' => " . var_export($dbUser, true) . ",\n    'password' => " . var_export($dbPassword, true) . ",\n    'charset' => 'utf8mb4',\n];\n");

$merges = ['web.php' => 'webship-test.php', 'console.php' => 'webship-test-console.php'];
foreach ($merges as $file => $extra) {
    webship_test_edit("$root/config/$file", function ($text) use ($extra) {
        if (strpos($text, $extra) !== false) {
            return $text;
        }
        $pos = strrpos($text, 'return $config;');
        if ($pos === false) {
            fwrite(STDERR, "config/$extra: no \"return \$config;\" to merge into.\n");
            exit(1);
        }
        return substr($text, 0, $pos) . "// The pack's test app.\nreturn \\yii\\helpers\\ArrayHelper::merge(\$config, require __DIR__ . '/$extra');" . substr($text, $pos + strlen('return $config;'));
    });
}

webship_test_edit("$root/controllers/SiteController.php", function ($text) {
    return str_replace("'fixedVerifyCode' => YII_ENV_TEST ? 'testme' : null,", "'fixedVerifyCode' => 'testme',", $text);
});
if (strpos(file_get_contents("$root/controllers/SiteController.php"), "'fixedVerifyCode' => 'testme',") === false) {
    fwrite(STDERR, "controllers/SiteController.php: the verification code of the contact form was not found.\n");
    exit(1);
}
echo "The test app is wired in.\n";
