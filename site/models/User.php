<?php

namespace app\models;

use Yii;
use yii\db\ActiveRecord;
use yii\web\IdentityInterface;

/**
 * An account of the login form, kept in the user table (the pack's test app
 * replaces the application template's fixed list of two accounts with it).
 * The form's LoginForm model calls findByUsername() and checks the password
 * against $user->passwordHash.
 *
 * @property int $id
 * @property string $username
 * @property string $email
 * @property string $auth_key
 * @property string $password_hash
 * @property int $created_at
 */
class User extends ActiveRecord implements IdentityInterface
{
    public static function tableName()
    {
        return '{{%user}}';
    }

    public static function findIdentity($id)
    {
        return static::findOne($id);
    }

    public static function findIdentityByAccessToken($token, $type = null)
    {
        return null;
    }

    public static function findByUsername($username)
    {
        return static::findOne(['username' => (string) $username]);
    }

    public function getId()
    {
        return $this->id;
    }

    public function getAuthKey()
    {
        return $this->auth_key;
    }

    public function validateAuthKey($authKey)
    {
        return $this->auth_key !== null && hash_equals($this->auth_key, (string) $authKey);
    }

    /** The hash the template's LoginForm checks the password against. */
    public function getPasswordHash()
    {
        return $this->password_hash;
    }

    public function validatePassword($password)
    {
        return Yii::$app->security->validatePassword((string) $password, $this->password_hash);
    }

    public function setPassword($password)
    {
        $this->password_hash = Yii::$app->security->generatePasswordHash($password);
    }
}
