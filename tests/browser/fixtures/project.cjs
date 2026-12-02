const files = {
  "pages/default.xml": `<?xml version="1.0" encoding="UTF-8"?>
<template xmlns="http://schemas.sulu.io/template/template"
          xmlns:xi="http://www.w3.org/2001/XInclude">
    <key>default</key>
    <view>templates/default</view>
    <controller>Sulu\\Bundle\\WebsiteBundle\\Controller\\DefaultController::indexAction</controller>
    <cacheLifetime>2400</cacheLifetime>
    <meta><title lang="en">Default</title><title lang="de">Standard</title></meta>
    <properties>
        <property name="title" type="text_line" mandatory="true">
            <meta><title lang="en">Page title</title><title lang="de">Seitentitel</title></meta>
            <tag name="sulu.rlp.part"/>
        </property>
        <property name="url" type="resource_locator" mandatory="true">
            <meta><title lang="en">Resource locator</title></meta>
            <tag name="sulu.rlp"/>
        </property>
        <section name="intro">
            <meta><title lang="en">Introduction</title></meta>
            <properties>
                <property name="headline" type="text_line" colspan="8">
                    <meta><title lang="en">Headline</title></meta>
                </property>
                <property name="theme" type="single_select" colspan="4">
                    <meta><title lang="en">Color theme</title></meta>
                    <params><param name="values" type="collection">
                        <param name="light"><meta><title lang="en">Light</title></meta></param>
                        <param name="dark"><meta><title lang="en">Dark</title></meta></param>
                    </param><param name="default_value" value="light"/></params>
                </property>
                <property name="description" type="text_area">
                    <meta><title lang="en">Description</title></meta>
                </property>
            </properties>
        </section>
        <block name="content" default-type="text" minOccurs="0">
            <meta><title lang="en">Content blocks</title></meta>
            <types><type ref="text"/></types>
        </block>
        <xi:include href="../includes/seo.xml" xpointer="xmlns(sulu=http://schemas.sulu.io/template/template) xpointer(/sulu:properties/*)"/>
    </properties>
</template>`,
  "includes/seo.xml": `<?xml version="1.0" encoding="UTF-8"?>
<properties xmlns="http://schemas.sulu.io/template/template">
    <section name="seo">
        <meta><title lang="en">Search engine optimization</title></meta>
        <properties>
            <property name="seoTitle" type="text_line"><meta><title lang="en">SEO title</title></meta></property>
            <property name="seoDescription" type="text_area"><meta><title lang="en">Meta description</title></meta></property>
        </properties>
    </section>
</properties>`,
  "blocks/text.xml": `<?xml version="1.0" encoding="UTF-8"?>
<template xmlns="http://schemas.sulu.io/template/template">
    <key>text</key>
    <meta><title lang="en">Text</title></meta>
    <properties>
        <property name="heading" type="text_line"><meta><title lang="en">Heading</title></meta><tag name="sulu.block_preview"/></property>
        <property name="text" type="text_editor"><meta><title lang="en">Text</title></meta></property>
    </properties>
</template>`,
};

module.exports = {
  version: 1,
  files,
  active: "pages/default.xml",
  locale: "en",
};
