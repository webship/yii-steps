<?php

use yii\db\Migration;

/**
 * The tables of the pack's test app: the accounts of the login form, and the
 * country table of the framework guide ("Working with Databases"), the one its
 * code generator page builds a list and its forms from, with the guide's rows
 * and two more (so the list runs to three pages of five).
 */
class m261219_000000_webship_test extends Migration
{
    public function safeUp()
    {
        $this->createTable('{{%user}}', [
            'id' => $this->primaryKey(),
            'username' => $this->string(64)->notNull()->unique(),
            'email' => $this->string(255)->notNull()->unique(),
            'auth_key' => $this->string(32)->notNull(),
            'password_hash' => $this->string(255)->notNull(),
            'created_at' => $this->integer()->notNull(),
        ]);

        $this->createTable('{{%country}}', [
            'code' => $this->char(2)->notNull(),
            'name' => $this->char(52)->notNull(),
            'population' => $this->integer(11)->notNull()->defaultValue(0),
        ]);
        $this->addPrimaryKey('pk_country', '{{%country}}', 'code');

        $this->batchInsert('{{%country}}', ['code', 'name', 'population'], [
            ['AU', 'Australia', 24016400],
            ['BR', 'Brazil', 205722000],
            ['CA', 'Canada', 35985751],
            ['CN', 'China', 1375210000],
            ['DE', 'Germany', 81459000],
            ['ES', 'Spain', 46423064],
            ['FR', 'France', 64513242],
            ['GB', 'United Kingdom', 65097000],
            ['IN', 'India', 1285400000],
            ['JP', 'Japan', 126958472],
            ['RU', 'Russia', 146519759],
            ['US', 'United States', 322976000],
        ]);
    }

    public function safeDown()
    {
        $this->dropTable('{{%country}}');
        $this->dropTable('{{%user}}');
    }
}
