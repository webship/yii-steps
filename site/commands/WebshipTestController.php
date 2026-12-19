<?php

namespace app\commands;

use app\models\User;
use Yii;
use yii\console\Controller;
use yii\console\ExitCode;
use yii\helpers\Console;

/**
 * The accounts and the counts of the pack's test app.
 *
 *   php yii webship-test/users            make (or make again) the accounts and their roles
 *   php yii webship-test/users cancel     remove the accounts (their roles stay)
 *   php yii webship-test/counts           print what the app holds, to compare two runs of a suite
 *
 * WEBSHIP_TEST_USERS names other accounts: "name:role,name:role" (each role is
 * administrator, editor or viewer); the default is the three below.
 *
 * The accounts are configuration: the build makes them, the suites never make
 * or delete one. The password is the workspace's shared test password, or the
 * first line of the file WEBSHIP_TEST_PASSWORD_FILE names (the build passes it
 * that way, never on a command line).
 */
class WebshipTestController extends Controller
{
    /** The accounts, their role and their display name. */
    const ACCOUNTS = [
        'administrator' => 'administrator',
        'editor' => 'editor',
        'viewer' => 'viewer',
    ];

    /** The roles, each with its permission and the role it takes over. */
    const ROLES = [
        'viewer' => ['viewRecords', null],
        'editor' => ['changeRecords', 'viewer'],
        'administrator' => ['deleteRecords', 'editor'],
    ];

    private function password()
    {
        $file = getenv('WEBSHIP_TEST_PASSWORD_FILE');
        if ($file) {
            $path = Yii::getAlias('@app') . '/' . ltrim($file, '/');
            $path = is_file($file) ? $file : $path;
            $line = trim((string) strtok((string) file_get_contents($path), "\n"));
            if ($line !== '') {
                return $line;
            }
        }
        return 'dD.123123ddd';
    }

    /** The accounts to make, by name, with their role. */
    private function accounts()
    {
        $list = trim((string) getenv('WEBSHIP_TEST_USERS'));
        if ($list === '') {
            return self::ACCOUNTS;
        }
        $accounts = [];
        foreach (explode(',', $list) as $item) {
            [$name, $role] = array_pad(explode(':', trim($item), 2), 2, 'viewer');
            if (!isset(self::ROLES[$role])) {
                throw new \yii\console\Exception("The role of {$name} must be one of " . implode(', ', array_keys(self::ROLES)) . ", not {$role}.");
            }
            $accounts[$name] = $role;
        }
        return $accounts;
    }

    public function actionUsers($action = 'add')
    {
        $auth = Yii::$app->authManager;
        if ($action === 'cancel') {
            foreach (array_keys($this->accounts()) as $username) {
                $user = User::findByUsername($username);
                if ($user) {
                    $auth->revokeAll($user->id);
                    $user->delete();
                    $this->stdout("The account {$username} is removed.\n");
                }
            }
            return ExitCode::OK;
        }
        if ($action !== 'add') {
            $this->stderr("The action is add or cancel, not {$action}.\n");
            return ExitCode::USAGE;
        }
        $previous = null;
        foreach (self::ROLES as $roleName => [$permissionName, $parent]) {
            $permission = $auth->getPermission($permissionName) ?: $auth->createPermission($permissionName);
            if (!$auth->getPermission($permissionName)) {
                $auth->add($permission);
            }
            $role = $auth->getRole($roleName) ?: $auth->createRole($roleName);
            if (!$auth->getRole($roleName)) {
                $auth->add($role);
            }
            if (!$auth->hasChild($role, $permission)) {
                $auth->addChild($role, $permission);
            }
            if ($parent && !$auth->hasChild($role, $auth->getRole($parent))) {
                $auth->addChild($role, $auth->getRole($parent));
            }
        }

        $password = $this->password();
        foreach ($this->accounts() as $username => $roleName) {
            $user = User::findByUsername($username) ?: new User(['username' => $username, 'created_at' => time()]);
            $user->email = $username . '@example.com';
            $user->auth_key = Yii::$app->security->generateRandomString(32);
            $user->setPassword($password);
            $user->save(false);
            $auth->revokeAll($user->id);
            $auth->assign($auth->getRole($roleName), $user->id);
            $this->stdout("The account {$username} ({$user->email}) has the role {$roleName}.\n");
        }
        return ExitCode::OK;
    }

    public function actionCounts()
    {
        $db = Yii::$app->db;
        $users = $db->createCommand('SELECT username FROM {{%user}} ORDER BY username')->queryColumn();
        $countries = $db->createCommand('SELECT code, name, population FROM {{%country}} ORDER BY code')->queryAll();
        $assignments = $db->createCommand('SELECT COUNT(*) FROM {{%auth_assignment}}')->queryScalar();
        $this->stdout('accounts ' . count($users) . ' (' . implode(', ', $users) . ")\n");
        $this->stdout('role assignments ' . $assignments . "\n");
        $this->stdout('countries ' . count($countries) . ' ' . md5(json_encode($countries)) . "\n");
        return ExitCode::OK;
    }
}
